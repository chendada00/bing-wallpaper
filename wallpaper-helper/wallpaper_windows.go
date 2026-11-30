
//go:build windows

package main

import (
	"errors"
	"fmt"
	"syscall"
	"unsafe"
)

const (
	spiSetDeskWallpaper = 0x0014
	spifUpdateIniFile   = 0x01
	spifSendChange      = 0x02

	// Windows Registry
	hkeyCurrentUser = 0x80000001
	keySetValue     = 0x0002
	regSz           = 1

	// Windows wallpaper style:
	// 0  = Center
	// 2  = Stretch
	// 6  = Fit
	// 10 = Fill
	// 22 = Span
	wallpaperStyleFill = "10"
	tileWallpaperOff   = "0"
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	advapi32 = syscall.NewLazyDLL("advapi32.dll")

	procSPI  = user32.NewProc("SystemParametersInfoW")
	procDisp = user32.NewProc("GetSystemMetrics")

	procRegOpenKeyEx = advapi32.NewProc("RegOpenKeyExW")
	procRegSetValue  = advapi32.NewProc("RegSetValueExW")
	procRegCloseKey  = advapi32.NewProc("RegCloseKey")
)

// setWallpaper applies imgPath to every connected display.
//
// Before applying the wallpaper, force Windows to use Fill mode.
// This prevents the previous Span/Fit/Stretch setting from being reused.
func setWallpaper(imgPath string) error {
	// Step 1: Set Windows wallpaper display mode to Fill.
	if err := setWallpaperStyleFill(); err != nil {
		return fmt.Errorf("设置壁纸填充模式失败: %w", err)
	}

	// Step 2: Convert image path to UTF-16.
	ptr, err := syscall.UTF16PtrFromString(imgPath)
	if err != nil {
		return fmt.Errorf("路径编码失败: %w", err)
	}

	// Step 3: Apply wallpaper to all connected displays.
	// uiParam = 0; the wallpaper style is configured separately
	// through HKCU\Control Panel\Desktop.
	r1, _, e := procSPI.Call(
		uintptr(spiSetDeskWallpaper),
		0,
		uintptr(unsafe.Pointer(ptr)),
		uintptr(spifUpdateIniFile|spifSendChange),
	)

	if r1 == 0 {
		if e != nil && e.Error() != "The operation completed successfully." {
			return fmt.Errorf("设置壁纸失败: %w", e)
		}
		return errors.New("设置壁纸失败: 系统调用返回 0")
	}

	// Step 4: Refresh desktop on all monitors.
	notifyBackgroundChange()

	return nil
}

// setWallpaperStyleFill forces Windows desktop wallpaper to Fill mode.
//
// Registry:
// HKCU\Control Panel\Desktop
//
// WallpaperStyle = "10"  -> Fill
// TileWallpaper  = "0"   -> Disable tiling
func setWallpaperStyleFill() error {
	subKey, err := syscall.UTF16PtrFromString(
		`Control Panel\Desktop`,
	)
	if err != nil {
		return fmt.Errorf("注册表路径编码失败: %w", err)
	}

	var key uintptr

	// Open current user's desktop settings.
	r1, _, _ := procRegOpenKeyEx.Call(
		uintptr(hkeyCurrentUser),
		uintptr(unsafe.Pointer(subKey)),
		0,
		uintptr(keySetValue),
		uintptr(unsafe.Pointer(&key)),
	)

	if r1 != 0 {
		return fmt.Errorf("打开壁纸注册表失败: %w", syscall.Errno(r1))
	}

	defer procRegCloseKey.Call(key)

	// Set WallpaperStyle = 10 (Fill).
	if err := setRegistryString(key, "WallpaperStyle", wallpaperStyleFill); err != nil {
		return fmt.Errorf("设置 WallpaperStyle 失败: %w", err)
	}

	// Set TileWallpaper = 0 (Disable tiling).
	if err := setRegistryString(key, "TileWallpaper", tileWallpaperOff); err != nil {
		return fmt.Errorf("设置 TileWallpaper 失败: %w", err)
	}

	return nil
}

// setRegistryString writes a REG_SZ value.
func setRegistryString(key uintptr, name, value string) error {
	namePtr, err := syscall.UTF16PtrFromString(name)
	if err != nil {
		return err
	}

	data, err := syscall.UTF16FromString(value)
	if err != nil {
		return err
	}

	r1, _, _ := procRegSetValue.Call(
		key,
		uintptr(unsafe.Pointer(namePtr)),
		0,
		uintptr(regSz),
		uintptr(unsafe.Pointer(&data[0])),
		uintptr(len(data)*2),
	)

	if r1 != 0 {
		return syscall.Errno(r1)
	}

	return nil
}

// notifyBackgroundChange broadcasts a wallpaper change notification.
func notifyBackgroundChange() {
	const (
		wmSettingChange = 0x001A
		hwndBroadcast   = 0xFFFF
	)

	p, err := syscall.UTF16PtrFromString("Wallpaper")
	if err != nil {
		return
	}

	user32.NewProc("SendMessageTimeoutW").Call(
		uintptr(hwndBroadcast),
		uintptr(wmSettingChange),
		0,
		uintptr(unsafe.Pointer(p)),
		0x0002, // SMTO_ABORTIFHUNG
		1000,
		0,
	)
}
