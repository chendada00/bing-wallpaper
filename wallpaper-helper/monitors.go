package main

// monitorInfo describes one connected physical display.
type monitorInfo struct {
	// Index is the 0-based order used by bingwp://set?monitor=<index>.
	Index int `json:"index"`
	// Name is a short human readable label, e.g. "显示器 1".
	Name string `json:"name"`
	// Width and Height are the display resolution in pixels.
	Width  int `json:"width"`
	Height int `json:"height"`
	// Primary marks the system's main display.
	Primary bool `json:"primary"`
}
