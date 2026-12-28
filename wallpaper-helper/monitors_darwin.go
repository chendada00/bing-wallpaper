//go:build darwin

package main

import (
	"encoding/json"
	"fmt"
	"os/exec"
	"strings"
)

// spDisplays is the minimal subset of `system_profiler SPDisplaysDataType -json`
// that we need to enumerate physical displays on macOS.
type spDisplays struct {
	SPDisplaysDataType []struct {
		SpdisplaysDisplays []spDisplayDevice `json:"spdisplays_displays"`
		Ndrvs              []spDisplayDevice `json:"_spdisplays_ndrvs"`
	} `json:"SPDisplaysDataType"`
}

type spDisplayDevice struct {
	Name                 string `json:"_name"`
	SpdisplaysResolution string `json:"_spdisplays_resolution"`
	SpdisplaysMain       string `json:"spdisplays_main"`
}

// listMonitors parses system_profiler output to enumerate connected displays.
// macOS System Events models each monitor/Space pair as a "desktop", so this
// returns one entry per physical display in the same order used by the
// setWallpaper AppleScript loop.
func listMonitors() ([]monitorInfo, error) {
	out, err := exec.Command("system_profiler", "SPDisplaysDataType", "-json").Output()
	if err != nil {
		return nil, fmt.Errorf("调用 system_profiler 失败: %w", err)
	}

	var prof spDisplays
	if err := json.Unmarshal(out, &prof); err != nil {
		return nil, fmt.Errorf("解析显示器信息失败: %w", err)
	}

	var devices []spDisplayDevice
	for _, gpu := range prof.SPDisplaysDataType {
		if len(gpu.Ndrvs) > 0 {
			devices = append(devices, gpu.Ndrvs...)
		} else {
			devices = append(devices, gpu.SpdisplaysDisplays...)
		}
	}

	// Fall back to AppleScript's desktop count when system_profiler reports no
	// display entries (some virtual / remote setups).
	if len(devices) == 0 {
		return listMonitorsAppleScript()
	}

	monitors := make([]monitorInfo, 0, len(devices))
	for i, dev := range devices {
		w, h := parseResolution(dev.SpdisplaysResolution)
		monitors = append(monitors, monitorInfo{
			Index:   i,
			Name:    dev.Name,
			Width:   w,
			Height:  h,
			Primary: dev.SpdisplaysMain == "spdisplays_yes",
		})
	}
	return monitors, nil
}

func parseResolution(s string) (int, int) {
	// Typical value: "1920 x 1080" or "2560 x 1440 (Retina)" or "5120 x 2880".
	s = strings.ToLower(s)
	parts := strings.Fields(s)
	for i := 0; i+2 < len(parts); i++ {
		if parts[i+1] == "x" {
			var w, h int
			if _, err := fmt.Sscanf(parts[i], "%d", &w); err == nil {
				if _, err := fmt.Sscanf(parts[i+2], "%d", &h); err == nil {
					return w, h
				}
			}
		}
	}
	return 0, 0
}

func listMonitorsAppleScript() ([]monitorInfo, error) {
	const script = `tell application "System Events"
	set n to count of every desktop
	set out to ""
	repeat with i from 1 to n
		set out to out & (name of desktop i) & linefeed
	end repeat
	return out
end tell`
	out, err := exec.Command("osascript", "-e", script).Output()
	if err != nil {
		return nil, fmt.Errorf("读取显示器数量失败: %w", err)
	}
	lines := strings.Split(strings.TrimSpace(string(out)), "\n")
	monitors := make([]monitorInfo, 0, len(lines))
	for i, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		monitors = append(monitors, monitorInfo{
			Index:   i,
			Name:    line,
			Primary: i == 0,
		})
	}
	return monitors, nil
}

// setWallpaperForMonitor applies the wallpaper when a specific monitor index
// was requested. macOS has no public lock screen API: lock and both degrade to
// desktop wallpaper, so the monitor index always applies to the desktop.
func setWallpaperForMonitor(imgPath, target string, monitor int) error {
	return setWallpaperOnMonitor(imgPath, monitor)
}

// setWallpaperOnMonitor applies imgPath to a single desktop (1-based index of
// System Events' `every desktop` list). monitor < 0 applies to every desktop.
func setWallpaperOnMonitor(imgPath string, monitor int) error {
	quoted := appleScriptString(imgPath)
	var script string
	if monitor < 0 {
		script = fmt.Sprintf(`set picturePath to POSIX file %s
tell application "System Events"
	repeat with theDesktop in every desktop
		set picture of theDesktop to picturePath
	end repeat
end tell`, quoted)
	} else {
		script = fmt.Sprintf(`set picturePath to POSIX file %s
tell application "System Events"
	set picture of desktop %d to picturePath
end tell`, quoted, monitor+1)
	}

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
