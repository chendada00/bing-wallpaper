//go:build windows || darwin

package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"strconv"
	"time"
)

// detectResponse is the JSON payload returned by the temporary local server.
type detectResponse struct {
	OK       bool          `json:"ok"`
	Version  string        `json:"version"`
	Count    int           `json:"count"`
	Monitors []monitorInfo `json:"monitors"`
}

// serveDetect enumerates the connected displays and exposes the result on a
// short-lived HTTP server bound to 127.0.0.1:<port>.
//
// The server answers exactly one authenticated request, then shuts itself down
// and the helper process exits. There is no keep-alive and no background
// service left behind: the port is occupied only for the few seconds between
// the protocol launch and the browser reading the result. A hard timeout
// guarantees the process never lingers if the browser never connects.
func serveDetect(portStr, token string) error {
	port, err := strconv.Atoi(portStr)
	if err != nil || port < 1 || port > 65535 {
		return fmt.Errorf("无效的端口号: %s", portStr)
	}
	if token == "" {
		return fmt.Errorf("检测请求缺少 token")
	}

	monitors, err := listMonitors()
	if err != nil {
		return fmt.Errorf("检测显示器失败: %w", err)
	}
	if len(monitors) == 0 {
		monitors = []monitorInfo{}
	}

	payload, err := json.Marshal(detectResponse{
		OK:       true,
		Version:  helperVersionString(),
		Count:    len(monitors),
		Monitors: monitors,
	})
	if err != nil {
		return err
	}

	addr := net.JoinHostPort("127.0.0.1", strconv.Itoa(port))
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return fmt.Errorf("启动本地检测服务失败: %w", err)
	}

	done := make(chan struct{}, 1)
	srv := &http.Server{
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "*")
			w.Header().Set("Access-Control-Allow-Private-Network", "true")
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("Connection", "close")
			w.Header().Set("Content-Type", "application/json; charset=utf-8")

			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}

			// Only allow the page that triggered detection to read the result.
			if r.URL.Query().Get("token") != token {
				http.Error(w, "forbidden", http.StatusForbidden)
				return
			}

			_, _ = w.Write(payload)
			if f, ok := w.(http.Flusher); ok {
				f.Flush()
			}

			// Signal shutdown only after the response has been flushed so the
			// browser reliably receives the monitor count before we exit.
			select {
			case done <- struct{}{}:
			default:
			}
		}),
		ReadHeaderTimeout: 5 * time.Second,
	}

	serveErr := make(chan error, 1)
	go func() {
		serveErr <- srv.Serve(ln)
	}()

	select {
	case <-done:
		// Give the TCP stack a brief moment to deliver the response, then close.
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
		return nil
	case <-time.After(15 * time.Second):
		ctx, cancel := context.WithTimeout(context.Background(), time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
		return nil
	case err := <-serveErr:
		if err != nil && err != http.ErrServerClosed {
			return fmt.Errorf("本地检测服务异常: %w", err)
		}
		return nil
	}
}
