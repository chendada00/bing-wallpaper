package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"image/jpeg"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"golang.org/x/image/webp"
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

// imageFormat describes how a downloaded image should be stored.
type imageFormat struct {
	// ext is the file extension matching the actual image bytes.
	ext string
	// transcode marks formats Windows/macOS cannot use directly as wallpaper
	// (currently WebP), which are converted to JPEG before saving.
	transcode bool
}

// detectImageFormat sniffs the image format from the leading bytes instead of
// trusting the URL suffix or Content-Type. The gallery serves PNG and WebP
// wallpapers, sometimes with application/octet-stream, so the extension must
// follow the real content: Windows picks the decoder by file extension and
// fails with an HRESULT error when a WebP/PNG file is saved as .jpg.
func detectImageFormat(head []byte) (imageFormat, error) {
	switch {
	case len(head) >= 3 && head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF:
		return imageFormat{ext: ".jpg"}, nil
	case len(head) >= 8 &&
		bytes.Equal(head[:8], []byte{0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A}):
		return imageFormat{ext: ".png"}, nil
	case len(head) >= 6 &&
		(bytes.HasPrefix(head, []byte("GIF87a")) || bytes.HasPrefix(head, []byte("GIF89a"))):
		return imageFormat{ext: ".gif"}, nil
	case len(head) >= 2 && head[0] == 'B' && head[1] == 'M':
		return imageFormat{ext: ".bmp"}, nil
	case len(head) >= 12 &&
		bytes.HasPrefix(head, []byte("RIFF")) &&
		bytes.Equal(head[8:12], []byte("WEBP")):
		return imageFormat{ext: ".jpg", transcode: true}, nil
	default:
		return imageFormat{}, errors.New("不是受支持的图片格式")
	}
}

// sniffFileFormat reads the leading bytes of path and detects its format.
func sniffFileFormat(path string) (imageFormat, error) {
	f, err := os.Open(path)
	if err != nil {
		return imageFormat{}, err
	}
	defer f.Close()

	head := make([]byte, 16)
	n, err := io.ReadFull(f, head)
	if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) && !errors.Is(err, io.EOF) {
		return imageFormat{}, err
	}
	return detectImageFormat(head[:n])
}

// fetchImage downloads src and saves it under dir as base+ext. The extension
// follows the actual image format, and WebP is transcoded to JPEG because
// Windows/macOS cannot apply WebP directly as a desktop wallpaper.
//
// The file is written to a temporary path first and moved into place only
// after the whole download succeeds, so a failed download never leaves a
// truncated image behind (which would show up as a corrupt wallpaper).
func fetchImage(src, dir, base string) (string, error) {
	tmpName, err := downloadToTemp(src, dir)
	if err != nil {
		return "", err
	}
	defer os.Remove(tmpName)

	format, err := sniffFileFormat(tmpName)
	if err != nil {
		return "", err
	}

	if format.transcode {
		jpgName, err := convertToJPEG(tmpName, dir)
		if err != nil {
			return "", fmt.Errorf("WebP 转 JPEG 失败: %w", err)
		}
		defer os.Remove(jpgName)
		tmpName = jpgName
	}

	dest := filepath.Join(dir, base+format.ext)
	if err := placeFile(tmpName, dest); err != nil {
		// The destination may be locked because Windows is using it as the
		// current wallpaper; fall back to a fresh file name instead of failing.
		unique := filepath.Join(
			dir,
			fmt.Sprintf("%s-%d%s", base, time.Now().UnixNano(), format.ext),
		)
		if uniqueErr := placeFile(tmpName, unique); uniqueErr != nil {
			return "", errors.Join(err, uniqueErr)
		}
		return unique, nil
	}

	return dest, nil
}

// downloadToTemp downloads src into a temporary file inside dir.
func downloadToTemp(src, dir string) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), downloadTimeout)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, src, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "image/avif,image/webp,image/jpeg,image/png,image/*,*/*;q=0.8")

	resp, err := newClient().Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("HTTP %d", resp.StatusCode)
	}

	// Guard against an HTML error page being saved as an image.
	ct := resp.Header.Get("Content-Type")
	if ct != "" && !isImageContentType(ct) {
		return "", fmt.Errorf("返回的不是图片 (%s)", ct)
	}

	tmp, err := os.CreateTemp(dir, ".bingwp-*.tmp")
	if err != nil {
		return "", err
	}
	tmpName := tmp.Name()
	ok := false
	defer func() {
		if !ok {
			_ = os.Remove(tmpName)
		}
	}()

	written, err := io.Copy(tmp, resp.Body)
	if err != nil {
		tmp.Close()
		return "", err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return "", err
	}
	if err := tmp.Close(); err != nil {
		return "", err
	}

	// A wallpaper smaller than this is certainly an error page or a stub.
	if written < 20*1024 {
		return "", fmt.Errorf("图片太小 (%d 字节)", written)
	}

	_ = os.Chmod(tmpName, 0o644)
	ok = true
	return tmpName, nil
}

// convertToJPEG decodes a WebP file and encodes it as JPEG in dir.
func convertToJPEG(src, dir string) (string, error) {
	in, err := os.Open(src)
	if err != nil {
		return "", err
	}
	defer in.Close()

	img, err := webp.Decode(in)
	if err != nil {
		return "", err
	}

	out, err := os.CreateTemp(dir, ".bingwp-*.jpg")
	if err != nil {
		return "", err
	}
	outName := out.Name()

	if err := jpeg.Encode(out, img, &jpeg.Options{Quality: 92}); err != nil {
		out.Close()
		_ = os.Remove(outName)
		return "", err
	}
	if err := out.Close(); err != nil {
		_ = os.Remove(outName)
		return "", err
	}

	_ = os.Chmod(outName, 0o644)
	return outName, nil
}

// placeFile moves src to dest. On Windows the wallpaper currently in use may
// be locked by Explorer and cannot be replaced in place, so fall back to
// copying over it.
func placeFile(src, dest string) error {
	if err := os.Rename(src, dest); err == nil {
		return nil
	} else if copyErr := copyFile(src, dest); copyErr != nil {
		return errors.Join(err, copyErr)
	}
	_ = os.Remove(src)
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
