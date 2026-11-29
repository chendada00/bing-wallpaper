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

	// uiParam bits understood by SystemParametersInfo for
	// SPI_SETDESKWALLPAPER document which monitors should receive the image.
	// On Windows 8+ the call applies to every monitor by default, but passing
	// an explicit empty target keeps the behaviour consistent across builds.
	maxPath = 4096
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	procSPI  = user32.NewProc("SystemParametersInfoW")
	procDisp = user32.NewProc("GetSystemMetrics")
)

// setWallpaper applies imgPath to every connected display.
func setWallpaper(imgPath string) error {
	ptr, err := syscall.UTF16PtrFromString(imgPath)
	if err != nil {
		return fmt.Errorf("路径编码失败: %w", err)
	}

	// uiParam = 0 lets the shell apply the image to all monitors.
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

	// Refresh the desktop so the change is visible immediately on every
	// monitor, including those that the shell caches aggressively.
	notifyBackgroundChange()

	return nil
}

// notifyBackgroundChange broadcasts a policy change so Explorer repaints the
// desktop on all monitors right away.
func notifyBackgroundChange() {
	const (
		wmSettingChange   = 0x001A
		hwndBroadcast     = 0xFFFF
		spiSetDesktopWall = 0x0014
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
