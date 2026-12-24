//go:build windows

package main

import (
	"fmt"
	"syscall"
	"unsafe"
)

// IDesktopWallpaper (Windows 8+) exposes per-monitor wallpaper control.
// CLSID_DesktopWallpaper = C2CF3110-460E-4FC1-B9D0-8A1C0C9CC4BD
// IID_IDesktopWallpaper  = B92B56A9-8B55-4E14-9A89-0199BBB6F93B
var (
	ole32 = syscall.NewLazyDLL("ole32.dll")

	procCoCreateInstance = ole32.NewProc("CoCreateInstance")
	procCoInitializeEx   = ole32.NewProc("CoInitializeEx")
	procCoUninitialize   = ole32.NewProc("CoUninitialize")
	procCoTaskMemFree    = ole32.NewProc("CoTaskMemFree")

	clsidDesktopWallpaper = guid{
		data1: 0xC2CF3110,
		data2: 0x460E,
		data3: 0x4FC1,
		data4: [8]byte{0xB9, 0xD0, 0x8A, 0x1C, 0x0C, 0x9C, 0xC4, 0xBD},
	}
	iidDesktopWallpaper = guid{
		data1: 0xB92B56A9,
		data2: 0x8B55,
		data3: 0x4E14,
		data4: [8]byte{0x9A, 0x89, 0x01, 0x99, 0xBB, 0xB6, 0xF9, 0x3B},
	}
)

type guid struct {
	data1 uint32
	data2 uint16
	data3 uint16
	data4 [8]byte
}

// IDesktopWallpaper vtable slots (after the 3 IUnknown methods).
const (
	vtblRelease                   = 2
	vtblSetWallpaper              = 3
	vtblGetWallpaper              = 4
	vtblGetMonitorDevicePathAt    = 5
	vtblGetMonitorDevicePathCount = 6
	vtblGetMonitorRECT            = 7
)

const (
	clsctxLocalServer = 4
	coinitApartment   = 2
	rpcChangedMode    = 0x80010106 // RPC_E_CHANGED_MODE
)

type winRect struct {
	Left   int32
	Top    int32
	Right  int32
	Bottom int32
}

// desktopWallpaper wraps the COM object and its vtable dispatch.
// Both pointers are unsafe.Pointer (never uintptr) so the GC and go vet stay happy.
type desktopWallpaper struct {
	ptr         unsafe.Pointer // points to the COM object; first word is the vtable
	vtbl        unsafe.Pointer
	changedMode bool
}

func callVtbl(iface unsafe.Pointer, vtbl unsafe.Pointer, index int, args ...uintptr) uintptr {
	fn := *(*uintptr)(unsafe.Add(vtbl, uintptr(index)*unsafe.Sizeof(uintptr(0))))
	all := append([]uintptr{uintptr(iface)}, args...)
	r1, _, _ := syscall.SyscallN(fn, all...)
	return r1
}

func newDesktopWallpaper() (*desktopWallpaper, error) {
	hr, _, _ := procCoInitializeEx.Call(0, coinitApartment)
	// RPC_E_CHANGED_MODE means COM is already initialized in another mode;
	// that is fine, we just must not call CoUninitialize in that case.
	changedMode := uint32(hr) == rpcChangedMode

	var iface unsafe.Pointer
	hr, _, _ = procCoCreateInstance.Call(
		uintptr(unsafe.Pointer(&clsidDesktopWallpaper)),
		0,
		clsctxLocalServer,
		uintptr(unsafe.Pointer(&iidDesktopWallpaper)),
		uintptr(unsafe.Pointer(&iface)),
	)
	if int32(hr) < 0 || iface == nil {
		if !changedMode {
			procCoUninitialize.Call()
		}
		return nil, fmt.Errorf("创建 IDesktopWallpaper 失败: 0x%08X", uint32(int32(hr)))
	}

	vtbl := *(*unsafe.Pointer)(iface)
	return &desktopWallpaper{
		ptr:         iface,
		vtbl:        vtbl,
		changedMode: changedMode,
	}, nil
}

func (d *desktopWallpaper) close() {
	if d.ptr != nil {
		callVtbl(d.ptr, d.vtbl, vtblRelease)
		d.ptr = nil
	}
	if !d.changedMode {
		procCoUninitialize.Call()
	}
}

func (d *desktopWallpaper) monitorCount() (uint32, error) {
	var count uint32
	hr := int32(callVtbl(d.ptr, d.vtbl, vtblGetMonitorDevicePathCount,
		uintptr(unsafe.Pointer(&count))))
	if hr < 0 {
		return 0, fmt.Errorf("获取显示器数量失败: 0x%08X", uint32(hr))
	}
	return count, nil
}

// monitorPathAt returns the COM-allocated device path for a monitor index.
// Caller must free it with CoTaskMemFree.
func (d *desktopWallpaper) monitorPathAt(index uint32) (*uint16, error) {
	var path *uint16
	hr := int32(callVtbl(d.ptr, d.vtbl, vtblGetMonitorDevicePathAt,
		uintptr(index), uintptr(unsafe.Pointer(&path))))
	if hr < 0 || path == nil {
		return nil, fmt.Errorf("读取显示器 %d 标识失败: 0x%08X", index, uint32(hr))
	}
	return path, nil
}

// listMonitors enumerates connected displays using IDesktopWallpaper.
func listMonitors() ([]monitorInfo, error) {
	d, err := newDesktopWallpaper()
	if err != nil {
		return nil, err
	}
	defer d.close()

	count, err := d.monitorCount()
	if err != nil {
		return nil, err
	}

	monitors := make([]monitorInfo, 0, count)
	for i := uint32(0); i < count; i++ {
		path, err := d.monitorPathAt(i)
		if err != nil {
			return nil, err
		}

		var r winRect
		hrRect := int32(callVtbl(d.ptr, d.vtbl, vtblGetMonitorRECT,
			uintptr(unsafe.Pointer(path)), uintptr(unsafe.Pointer(&r))))
		procCoTaskMemFree.Call(uintptr(unsafe.Pointer(path)))
		if hrRect < 0 {
			return nil, fmt.Errorf("读取显示器 %d 分辨率失败: 0x%08X", i, uint32(hrRect))
		}

		monitors = append(monitors, monitorInfo{
			Index:   int(i),
			Name:    fmt.Sprintf("显示器 %d", i+1),
			Width:   int(r.Right - r.Left),
			Height:  int(r.Bottom - r.Top),
			Primary: r.Left == 0 && r.Top == 0,
		})
	}

	return monitors, nil
}

// setWallpaperOnMonitor applies imgPath to a single display by index using
// IDesktopWallpaper::SetWallpaper. monitor < 0 applies to every display.
func setWallpaperOnMonitor(imgPath string, monitor int) error {
	if monitor < 0 {
		return setWallpaper(imgPath, "home")
	}

	if err := setWallpaperStyleFill(); err != nil {
		return fmt.Errorf("设置壁纸填充模式失败: %w", err)
	}

	d, err := newDesktopWallpaper()
	if err != nil {
		return err
	}
	defer d.close()

	count, err := d.monitorCount()
	if err != nil {
		return err
	}
	if monitor >= int(count) {
		return fmt.Errorf("显示器序号 %d 超出范围（共 %d 个）", monitor, count)
	}

	path, err := d.monitorPathAt(uint32(monitor))
	if err != nil {
		return err
	}
	defer procCoTaskMemFree.Call(uintptr(unsafe.Pointer(path)))

	imgPtr, err := syscall.UTF16PtrFromString(imgPath)
	if err != nil {
		return fmt.Errorf("路径编码失败: %w", err)
	}

	hrSet := int32(callVtbl(d.ptr, d.vtbl, vtblSetWallpaper,
		uintptr(unsafe.Pointer(path)), uintptr(unsafe.Pointer(imgPtr))))
	if hrSet < 0 {
		return fmt.Errorf("设置显示器 %d 壁纸失败: 0x%08X", monitor, uint32(hrSet))
	}

	notifyBackgroundChange()
	return nil
}
