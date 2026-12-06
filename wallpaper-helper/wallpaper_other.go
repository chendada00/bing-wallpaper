//go:build !windows && !darwin

package main

import "errors"

// setWallpaper is not implemented on this platform.
func setWallpaper(string, string) error {
	return errors.New("当前系统暂不支持设置壁纸")
}
