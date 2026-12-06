//go:build darwin

package main

import (
	"fmt"
	"os/exec"
	"strings"
)

// setWallpaper applies imgPath to every desktop (all displays and all Spaces).
//
// macOS has no public API for changing the login window / lock screen image:
// that setting lives in /Library/Preferences/com.apple.loginwindow and needs
// administrator rights. The lock screen follows the desktop wallpaper when
// the user enables "Show wallpaper in login window" in System Settings.
// Therefore home, lock and both all apply the desktop wallpaper here.
//
// macOS applies the wallpaper per "desktop" object, and each monitor/Space pair
// is one desktop. Looping over `every desktop` is the documented way to cover
// multiple monitors. Since macOS 14 the first write triggers a one-off system
// permission prompt, which the installer explains.
func setWallpaper(imgPath, target string) error {
	script := fmt.Sprintf(`set picturePath to POSIX file %s
tell application "System Events"
	repeat with theDesktop in every desktop
		set picture of theDesktop to picturePath
	end repeat
end tell`, appleScriptString(imgPath))

	cmd := exec.Command("osascript", "-e", script)
	out, err := cmd.CombinedOutput()
	if err != nil {
		msg := strings.TrimSpace(string(out))
		if msg == "" {
			msg = err.Error()
		}
		return fmt.Errorf("设置壁纸失败: %s", msg)
	}
	return nil
}

// appleScriptString quotes a Go string as an AppleScript string literal.
func appleScriptString(s string) string {
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, `"`, `\"`)
	return `"` + s + `"`
}
