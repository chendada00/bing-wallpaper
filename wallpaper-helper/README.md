# Bing 壁纸助手

把 Bing 壁纸网页上点一下就能换掉的桌面壁纸，变成一个真正装在本机的小程序。

浏览器出于安全限制没法直接改系统壁纸，所以需要这样一个本地程序配合。
安装一次之后，网页上点「设为壁纸」，壁纸就自动切换，不用再手动打开任何窗口。

## 它做什么

网页上的按钮会调起一个 `bingwp://` 链接，大致长这样：

```
bingwp://set?src=<官方UHD链接>,<自建镜像链接>&name=2026-11-29&target=home
```

程序收到链接后：

1. 按顺序尝试下载图片：先试 Bing 官方加速链接，失败就退回自建镜像
2. 存到 `~/Pictures/BingWallpaper/<日期>.jpg`
3. 按 `target` 设置壁纸：
   - `home`（默认）：桌面壁纸，所有显示器一起生效
   - `lock`：锁屏壁纸（仅 Windows）
   - `both`：桌面和锁屏（仅 Windows）
4. 静默退出

macOS 没有公开修改锁屏壁纸的接口（需要管理员权限），因此
`lock` / `both` 都会退化为设置桌面壁纸；锁屏是否显示该图由系统设置里的
「在登录窗口中显示壁纸」决定。

首次点击时浏览器会弹一次「是否打开 Bing 壁纸助手」，勾选「始终允许」后就不再打扰。

## 安装

### Windows

下载 `BingWallpaperHelper-Setup.exe`，双击安装即可。

安装是**当前用户级**的，不需要管理员权限，也不会弹 UAC。
程序装到 `%LOCALAPPDATA%\BingWallpaperHelper\`，协议写到 `HKCU\Software\Classes\bingwp`。

卸载走「设置 › 应用」或者开始菜单里的卸载快捷方式。

### macOS

下载 `BingWallpaperHelper.app` 和 `install-macos.command`，放在同一个文件夹，然后：

```bash
chmod +x install-macos.command
./install-macos.command
```

脚本会把 app 拷到 `~/Applications`，并向 LaunchServices 注册协议。

首次设置壁纸时，macOS 会请求控制「系统事件」的权限。去
**系统设置 › 隐私与安全性 › 自动化** 里勾选允许即可，只需一次。

## 从源码构建

需要 Go 1.21 或更高版本。

```bash
cd wallpaper-helper

./build.sh          # 构建当前平台
./build.sh all      # Windows + macOS 都构建（交叉编译，任意平台可跑）
./build.sh win      # 只构建 Windows，含 NSIS 安装包
./build.sh mac      # 只构建 macOS .app
```

产物：

| 文件 | 说明 |
| --- | --- |
| `build/bingwp-windows-amd64.exe` | Windows 主程序，无控制台窗口 |
| `build/BingWallpaperHelper.app` | macOS 应用包 |
| `dist-installer/BingWallpaperHelper-Setup.exe` | Windows 安装包 |

构建 Windows 安装包需要 [NSIS](https://nsis.sourceforge.io/)。如果本机装过
electron-builder，脚本会自动复用 `~/AppData/Local/electron-builder/Cache/nsis`
里的那份，不用另外装。

## 调试

程序支持手动调用，方便排查问题：

```bash
# 只下载、不改壁纸
./bingwp.exe --dry-run "bingwp://set?src=<图片地址>&name=test"

# 真正设置壁纸
./bingwp.exe "bingwp://set?src=<图片地址>&name=test"
```

不带参数运行会打印用法。

## 代码结构

| 文件 | 职责 |
| --- | --- |
| `main.go` | 入口、链接解析、文件名处理、错误提示 |
| `download.go` | 图片下载，多源回退，原子写入 |
| `wallpaper_windows.go` | Windows：桌面用 `SystemParametersInfo`，锁屏用 WinRT `LockScreen.SetImageFileAsync`（失败时回退缓存/注册表） |
| `wallpaper_darwin.go` | macOS：AppleScript 遍历 `every desktop` |
| `wallpaper_other.go` | 其他平台的占位实现 |
| `installer/` | NSIS 脚本、Info.plist、macOS 安装脚本 |

## 已知限制

- **多显示器**：Windows 和 macOS 都会把壁纸应用到所有显示器，目前不支持给不同
  显示器设不同的图。
- **macOS 权限**：从 macOS 14 开始，程序控制「系统事件」需要用户在系统设置里手动
  授权一次，这个没法绕过。
- **macOS 签名**：没有 Apple 开发者账号的话，app 未签名。首次打开可能需要右键
  「打开」来绕过 Gatekeeper。
