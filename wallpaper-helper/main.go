// Command wallpaper-helper sets the desktop wallpaper from a bingwp:// link.
//
// Usage (normally invoked by the browser through the registered protocol):
//
//	bingwp://set?src=<image url>&name=<file base name>&fallback=<backup url>
//
// The helper downloads the image, saves it under the user's Pictures folder,
// then applies it to every display. It exits silently on success so the browser
// shows nothing at all.
package main

import (
	"errors"
	"fmt"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

const (
	// protocolName is the scheme registered on the operating system.
	protocolName = "bingwp"

	// galleryDirName is the folder created inside the user's Pictures folder.
	galleryDirName = "BingWallpaper"

	// downloadTimeout bounds a single download attempt.
	downloadTimeout = 90 * time.Second
)

// dryRun downloads the image but leaves the current wallpaper untouched.
var dryRun bool

// request is the decoded form of a bingwp://set link.
type request struct {
	// Sources is the ordered list of image URLs to try.
	Sources []string
	// Name is the base file name (without extension) for the saved image.
	Name string
	// Date is used to group saved wallpapers when Name is empty.
	Date string
	// Target selects where the image is applied: home, lock or both.
	// Links without this field behave like home for backwards compatibility.
	Target string
	// Monitor selects a 0-based display index; -1 means every display.
	Monitor int
}

func main() {
	// Strip flags before looking for the protocol link.
	args := make([]string, 0, len(os.Args))
	for _, a := range os.Args[1:] {
		if a == "--dry-run" {
			dryRun = true
			continue
		}
		args = append(args, a)
	}

	// When launched without arguments (for example by double-clicking the
	// binary) fall back to CLI mode so the tool stays debuggable by hand.
	if len(args) == 0 {
		usage()
		os.Exit(2)
	}

	raw := args[0]
	// Windows passes protocol URLs verbatim; macOS may append them to an
	// existing argv, so pick the first argument that looks like a link.
	if !strings.Contains(raw, "://") {
		for _, arg := range args {
			if strings.Contains(arg, protocolName+"://") {
				raw = arg
				break
			}
		}
	}

	if err := run(raw); err != nil {
		// Report through a native dialog because a protocol-launched process
		// has no console attached.
		notifyError(err)
		os.Exit(1)
	}
}

func run(raw string) error {
	raw = strings.TrimSpace(raw)
	if !strings.Contains(raw, "://") {
		return fmt.Errorf("不是有效的 %s:// 链接", protocolName)
	}

	u, err := url.Parse(raw)
	if err != nil {
		return fmt.Errorf("链接解析失败: %w", err)
	}

	// bingwp://detect?port=<port>&token=<token> asks the helper to enumerate
	// displays and answer on a short-lived 127.0.0.1 HTTP server.
	if u.Host == "detect" {
		return serveDetect(u.Query().Get("port"), u.Query().Get("token"))
	}

	req, err := parseRequest(raw)
	if err != nil {
		return err
	}

	target, err := downloadFirst(req.Sources, req.Name, req.Date)
	if err != nil {
		return err
	}

	// --dry-run downloads the image without touching the current wallpaper,
	// which is what the automated tests use.
	if dryRun {
		fmt.Println(target)
		return nil
	}

	// Desktop wallpaper can target a single display. The lock screen is one
	// system-wide image (Windows only shows it on the primary display), so the
	// platform implementation ignores the monitor index for lock and applies
	// desktop per monitor + lock system-wide for both.
	if req.Monitor >= 0 {
		return setWallpaperForMonitor(target, req.Target, req.Monitor)
	}

	return setWallpaper(target, req.Target)
}

// parseRequest decodes a bingwp://set?src=...&name=... link.
func parseRequest(raw string) (request, error) {
	// Browsers on Windows sometimes hand over the link with extra escaping.
	raw = strings.TrimSpace(raw)
	if !strings.Contains(raw, "://") {
		return request{}, fmt.Errorf("不是有效的 %s:// 链接", protocolName)
	}

	u, err := url.Parse(raw)
	if err != nil {
		return request{}, fmt.Errorf("链接解析失败: %w", err)
	}

	if u.Host != "" && u.Host != "set" {
		return request{}, fmt.Errorf("不支持的指令: %s", u.Host)
	}

	// target 只接受三种值；空值按桌面处理，兼容旧版网页链接。
	target := strings.ToLower(strings.TrimSpace(u.Query().Get("target")))
	if target == "" {
		target = "home"
	}
	if target != "home" && target != "lock" && target != "both" {
		return request{}, fmt.Errorf("不支持的壁纸位置: %s", target)
	}

	q := u.Query()

	// src may carry several comma separated candidates in priority order.
	var sources []string
	for _, part := range strings.Split(q.Get("src"), ",") {
		if v := strings.TrimSpace(part); v != "" {
			sources = append(sources, v)
		}
	}
	// fallback is kept as a distinct field so old links keep working.
	if fb := strings.TrimSpace(q.Get("fallback")); fb != "" {
		sources = append(sources, fb)
	}

	if len(sources) == 0 {
		return request{}, errors.New("链接里没有图片地址")
	}

	// monitor 是可选的 0 起始显示器序号；缺省为 -1（所有显示器）。
	monitor := -1
	if m := strings.TrimSpace(q.Get("monitor")); m != "" {
		parsed, err := strconv.Atoi(m)
		if err != nil || parsed < 0 {
			return request{}, fmt.Errorf("无效的显示器序号: %s", m)
		}
		monitor = parsed
	}

	return request{
		Sources: sources,
		Name:    sanitizeName(q.Get("name")),
		Date:    sanitizeName(q.Get("date")),
		Target:  target,
		Monitor: monitor,
	}, nil
}

// sanitizeName strips characters that are illegal in file names on either
// Windows or macOS.
func sanitizeName(s string) string {
	s = strings.TrimSpace(s)
	if s == "" {
		return ""
	}
	var b strings.Builder
	for _, r := range s {
		switch r {
		case '/', '\\', ':', '*', '?', '"', '<', '>', '|', 0:
			continue
		}
		if r < 0x20 {
			continue
		}
		b.WriteRune(r)
	}
	out := strings.Trim(b.String(), " .")
	if len(out) > 80 {
		out = out[:80]
	}
	return out
}

// galleryPath returns the folder where wallpapers are stored, creating it.
func galleryPath() (string, error) {
	pics, err := picturesDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(pics, galleryDirName)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", fmt.Errorf("创建壁纸目录失败: %w", err)
	}
	return dir, nil
}

// picturesDir resolves the user's Pictures folder in a way that works on both
// platforms without cgo.
func picturesDir() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("无法定位用户目录: %w", err)
	}
	if runtime.GOOS == "darwin" {
		return filepath.Join(home, "Pictures"), nil
	}
	// Windows localises the folder name but the profile layout is stable, and
	// Pictures always resolves through the shell folder API. Use the
	// UserProfile\Pictures path which exists on every supported version.
	return filepath.Join(home, "Pictures"), nil
}

// downloadFirst tries each source in order and returns the saved file path.
func downloadFirst(sources []string, name, date string) (string, error) {
	dir, err := galleryPath()
	if err != nil {
		return "", err
	}

	base := name
	if base == "" {
		if date != "" {
			base = date
		} else {
			base = time.Now().Format("2006-01-02")
		}
	}

	var lastErr error
	for _, src := range sources {
		path, err := fetchImage(src, dir, base)
		if err != nil {
			lastErr = err
			continue
		}
		return path, nil
	}

	if lastErr == nil {
		lastErr = errors.New("没有可用的图片地址")
	}
	return "", fmt.Errorf("下载壁纸失败: %w", lastErr)
}

// notifyError surfaces a failure to the user without opening a console window.
func notifyError(err error) {
	msg := err.Error()
	switch runtime.GOOS {
	case "windows":
		// A message box through PowerShell keeps the helper dependency free.
		script := "Add-Type -AssemblyName PresentationFramework;" +
			"[System.Windows.MessageBox]::Show($env:BINGWP_ERROR,'Bing 壁纸','OK','Warning')|Out-Null"
		cmd := exec.Command("powershell.exe", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script)
		cmd.Env = append(os.Environ(), "BINGWP_ERROR="+msg)
		_ = cmd.Run()
	case "darwin":
		script := fmt.Sprintf("display notification %q with title %q", msg, "Bing 壁纸")
		_ = exec.Command("osascript", "-e", script).Run()
	default:
		fmt.Fprintln(os.Stderr, msg)
	}
}

func usage() {
	fmt.Fprintf(os.Stderr, `bingwp — 把 Bing 壁纸设为桌面或锁屏壁纸

用法:
  bingwp "bingwp://set?src=<图片地址>&name=<文件名>&target=<位置>&monitor=<序号>"
  bingwp "bingwp://detect?port=<端口>&token=<令牌>"

  target:  home（默认，桌面）、lock（锁屏）、both（桌面和锁屏）
  monitor: 可选的 0 起始显示器序号，省略则应用到所有显示器
           仅作用于桌面；锁屏为系统统一设置（Windows 仅在主显示器显示）

  detect 会在 127.0.0.1:<端口> 临时提供显示器列表，浏览器取走后自动退出。

macOS 只支持桌面壁纸，lock / both 会退化为桌面壁纸。

网页里的按钮会自动调用它，一般不需要手动运行。
`)
}
