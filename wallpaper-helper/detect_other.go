//go:build !windows && !darwin

package main

import "errors"

func serveDetect(string, string) error {
	return errors.New("当前系统暂不支持检测显示器")
}
