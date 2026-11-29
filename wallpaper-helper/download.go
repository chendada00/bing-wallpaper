package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

// userAgent is required by some CDNs (the Bing endpoint blocks empty agents).
const userAgent = "Mozilla/5.0 (compatible; BingWallpaperHelper/1.0)"

// newClient builds an HTTP client that prefers IPv4. Some networks resolve the
// CDN to an unreachable IPv6 address, which would otherwise stall the request
// until the dial timeout.
func newClient() *http.Client {
	dialer := &net.Dialer{
		Timeout:   15 * time.Second,
		KeepAlive: 30 * time.Second,
	}

	transport := &http.Transport{
		Proxy:                 http.ProxyFromEnvironment,
		DialContext:           dialer.DialContext,
		ForceAttemptHTTP2:     true,
		MaxIdleConns:          4,
		IdleConnTimeout:       30 * time.Second,
		TLSHandshakeTimeout:   15 * time.Second,
		ResponseHeaderTimeout: 30 * time.Second,
	}

	return &http.Client{
		Transport: transport,
		Timeout:   downloadTimeout,
	}
}

// fetchImage downloads src into dest. The file is written to a temporary path
// first and renamed on success, so a failed download never leaves a truncated
// image behind (which would show up as a corrupt wallpaper).
func fetchImage(src, dest string) error {
	ctx, cancel := context.WithTimeout(context.Background(), downloadTimeout)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, src, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "image/avif,image/webp,image/jpeg,image/*,*/*;q=0.8")

	resp, err := newClient().Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("HTTP %d", resp.StatusCode)
	}

	// Guard against an HTML error page being saved as a .jpg.
	ct := resp.Header.Get("Content-Type")
	if ct != "" && !isImageContentType(ct) {
		return fmt.Errorf("返回的不是图片 (%s)", ct)
	}

	tmp, err := os.CreateTemp(filepath.Dir(dest), ".bingwp-*.jpg")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()

	// Best effort cleanup if anything below fails.
	defer func() {
		if tmpName != "" {
			_ = os.Remove(tmpName)
		}
	}()

	written, err := io.Copy(tmp, resp.Body)
	if err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}

	// A wallpaper smaller than this is certainly an error page or a stub.
	if written < 20*1024 {
		return fmt.Errorf("图片太小 (%d 字节)", written)
	}

	os.Chmod(tmpName, 0o644)

	if err := os.Rename(tmpName, dest); err != nil {
		// On Windows the wallpaper currently in use is locked by Explorer and
		// cannot be replaced in place, so fall back to copying over it.
		if copyErr := copyFile(tmpName, dest); copyErr != nil {
			return errors.Join(err, copyErr)
		}
		_ = os.Remove(tmpName)
	}
	tmpName = ""

	return nil
}

func isImageContentType(ct string) bool {
	for _, prefix := range []string{"image/", "application/octet-stream"} {
		if len(ct) >= len(prefix) && ct[:len(prefix)] == prefix {
			return true
		}
	}
	return false
}

func copyFile(src, dest string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()

	out, err := os.Create(dest)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}
