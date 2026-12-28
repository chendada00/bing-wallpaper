//go:build windows

package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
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
	regDword        = 4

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

// setWallpaper applies imgPath to the requested target.
//
// home sets the desktop wallpaper, lock sets the lock screen,
// both applies both. Desktop wallpaper is applied to every display.
func setWallpaper(imgPath, target string) error {
	switch target {
	case "lock":
		return setLockScreen(imgPath)
	case "both":
		desktopErr := setDesktopWallpaper(imgPath)
		lockErr := setLockScreen(imgPath)

		if desktopErr != nil && lockErr != nil {
			return fmt.Errorf("桌面壁纸设置失败: %v；锁屏壁纸设置失败: %v", desktopErr, lockErr)
		}
		if desktopErr != nil {
			return fmt.Errorf("桌面壁纸设置失败（锁屏已设置）: %w", desktopErr)
		}
		if lockErr != nil {
			return fmt.Errorf("锁屏壁纸设置失败（桌面已设置）: %w", lockErr)
		}
		return nil
	default:
		return setDesktopWallpaper(imgPath)
	}
}

// setWallpaperForMonitor applies a wallpaper when a specific monitor index was
// requested.
//
// Windows lock screen is a single system-wide image shown on the primary
// display only, so it cannot be assigned to a secondary monitor. Therefore:
//   - home: desktop wallpaper on the selected display
//   - lock: lock screen system-wide (monitor ignored)
//   - both: desktop on the selected display + lock screen system-wide
func setWallpaperForMonitor(imgPath, target string, monitor int) error {
	switch target {
	case "lock":
		return setLockScreen(imgPath)
	case "both":
		desktopErr := setWallpaperOnMonitor(imgPath, monitor)
		lockErr := setLockScreen(imgPath)

		if desktopErr != nil && lockErr != nil {
			return fmt.Errorf("桌面壁纸设置失败: %v；锁屏壁纸设置失败: %v", desktopErr, lockErr)
		}
		if desktopErr != nil {
			return fmt.Errorf("桌面壁纸设置失败（锁屏已设置）: %w", desktopErr)
		}
		if lockErr != nil {
			return fmt.Errorf("锁屏壁纸设置失败（桌面已设置）: %w", lockErr)
		}
		return nil
	default:
		return setWallpaperOnMonitor(imgPath, monitor)
	}
}

// setDesktopWallpaper applies imgPath to every connected display.
//
// Before applying the wallpaper, force Windows to use Fill mode.
// This prevents the previous Span/Fit/Stretch setting from being reused.
func setDesktopWallpaper(imgPath string) error {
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

// setLockScreen changes the Windows lock screen background.
//
// Windows exposes SetImageFileAsync through WinRT. A plain Win32 process
// cannot call WinRT directly, so the documented API is invoked through a
// short-lived, hidden PowerShell process. If that fails (for example on a
// machine where PowerShell is restricted), the legacy registry/cache path
// is used as a fallback.
func setLockScreen(imgPath string) error {
	if err := setLockScreenWinRT(imgPath); err == nil {
		return nil
	} else {
		fmt.Fprintf(os.Stderr, "WinRT 锁屏设置失败，尝试兼容方式: %v\n", err)
	}

	return setLockScreenRegistry(imgPath)
}

// setLockScreenWinRT calls the supported WinRT API from PowerShell.
//
// Two details matter here:
//
//  1. PowerShell 5.1 does not resolve the AsTask extension method on WinRT
//     COM objects with `$op.AsTask()` — it throws "System.__ComObject does
//     not contain a method named AsTask". The extension methods must be
//     looked up on System.WindowsRuntimeSystemExtensions via reflection.
//
//  2. The helper is built with -H windowsgui, so spawning a console child
//     without CREATE_NO_WINDOW flashes a black window on screen.
func setLockScreenWinRT(imgPath string) error {
	const script = `$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime] | Out-Null
[Windows.System.UserProfile.LockScreen,Windows.System.UserProfile,ContentType=WindowsRuntime] | Out-Null

function AwaitOperation($op, $type) {
  $m = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and
    $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq ('IAsyncOperation' + [char]96 + '1')
  } | Select-Object -First 1

  $g = $m.MakeGenericMethod($type)
  $t = $g.Invoke($null, @($op))
  $t.Wait(-1) | Out-Null
  $t.Result
}

function AwaitAction($op) {
  $m = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and
    $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'
  } | Select-Object -First 1

  $t = $m.Invoke($null, @($op))
  $t.Wait(-1) | Out-Null
}

$file = AwaitOperation ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:BINGWP_IMAGE)) ([Windows.Storage.StorageFile])
AwaitAction ([Windows.System.UserProfile.LockScreen]::SetImageFileAsync($file))
`

	cmd := exec.Command(
		"powershell.exe",
		"-NoProfile",
		"-NonInteractive",
		"-WindowStyle", "Hidden",
		"-Command", script,
	)

	// CREATE_NO_WINDOW: never allocate a console for this child process.
	// -WindowStyle Hidden alone still produces a visible black flash when
	// the parent is a GUI-subsystem binary.
	cmd.SysProcAttr = &syscall.SysProcAttr{
		CreationFlags: 0x08000000,
	}

	cmd.Env = append(os.Environ(), "BINGWP_IMAGE="+imgPath)

	out, err := cmd.CombinedOutput()
	if err != nil {
		msg := strings.TrimSpace(string(out))
		if msg == "" {
			msg = err.Error()
		}
		return fmt.Errorf("调用系统锁屏接口失败: %s", msg)
	}

	return nil
}

// setLockScreenRegistry is the compatibility path: replace the cached
// lock-screen image and force the picture background type.
func setLockScreenRegistry(imgPath string) error {
	appData := os.Getenv("APPDATA")
	if appData == "" {
		return errors.New("找不到 APPDATA 目录")
	}

	themesDir := filepath.Join(appData, "Microsoft", "Windows", "Themes")
	if err := os.MkdirAll(themesDir, 0o755); err != nil {
		return fmt.Errorf("创建主题目录失败: %w", err)
	}

	data, err := os.ReadFile(imgPath)
	if err != nil {
		return fmt.Errorf("读取壁纸失败: %w", err)
	}

	cached := filepath.Join(themesDir, "TranscodedWallpaper")
	tmp := cached + ".bingwp.tmp"

	if err := os.WriteFile(tmp, data, 0o600); err != nil {
		return fmt.Errorf("写入锁屏缓存失败: %w", err)
	}

	// Rename over an existing file is not supported on Windows; remove the
	// old cache first and tolerate a missing file.
	_ = os.Remove(cached)

	if err := os.Rename(tmp, cached); err != nil {
		return fmt.Errorf("更新锁屏缓存失败: %w", err)
	}

	// BackgroundType = 0 selects a single picture instead of a slideshow
	// or Windows Spotlight, so the new image is actually displayed.
	if err := setLockScreenBackgroundType(); err != nil {
		return err
	}

	notifyBackgroundChange()
	notifyImmersiveChange()

	return nil
}

// setLockScreenBackgroundType forces the lock screen to use a picture.
func setLockScreenBackgroundType() error {
	subKey, err := syscall.UTF16PtrFromString(
		`Software\Microsoft\Windows\CurrentVersion\Explorer\Wallpapers`,
	)
	if err != nil {
		return fmt.Errorf("注册表路径编码失败: %w", err)
	}

	var key uintptr
	r1, _, _ := procRegOpenKeyEx.Call(
		uintptr(hkeyCurrentUser),
		uintptr(unsafe.Pointer(subKey)),
		0,
		uintptr(keySetValue),
		uintptr(unsafe.Pointer(&key)),
	)
	if r1 != 0 {
		return fmt.Errorf("打开锁屏注册表失败: %w", syscall.Errno(r1))
	}
	defer procRegCloseKey.Call(key)

	name, err := syscall.UTF16PtrFromString("BackgroundType")
	if err != nil {
		return err
	}

	var value uint32
	r1, _, _ = procRegSetValue.Call(
		key,
		uintptr(unsafe.Pointer(name)),
		0,
		uintptr(regDword),
		uintptr(unsafe.Pointer(&value)),
		uintptr(4),
	)
	if r1 != 0 {
		return fmt.Errorf("设置锁屏背景类型失败: %w", syscall.Errno(r1))
	}

	return nil
}

// notifyImmersiveChange asks Explorer to reload personalization settings.
func notifyImmersiveChange() {
	const (
		wmSettingChange = 0x001A
		hwndBroadcast   = 0xFFFF
	)

	p, err := syscall.UTF16PtrFromString("ImmersiveColorSet")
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
