//go:build !windows && !darwin

package main

import "errors"

func listMonitors() ([]monitorInfo, error) {
	return nil, errors.New("当前系统暂不支持检测显示器")
}

func setWallpaperOnMonitor(string, int) error {
	return errors.New("当前系统暂不支持按显示器设置壁纸")
}

func setWallpaperForMonitor(string, string, int) error {
	return errors.New("当前系统暂不支持按显示器设置壁纸")
}
