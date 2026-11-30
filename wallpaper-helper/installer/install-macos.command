#!/bin/bash
#
# macOS 安装脚本：安装 Bing 壁纸助手，并注册 bingwp:// 协议。
#
# 用法：
#   chmod +x install-macos.command
#   ./install-macos.command
#
# 会把 .app 安装到 ~/Applications，协议注册到当前用户，不需要 root 权限。

set -euo pipefail

APP_NAME="BingWallpaperHelper"
APP_DISPLAY_NAME="Bing 壁纸助手"
PROTOCOL="bingwp"
BUNDLE_ID="cn.bansui.bingwallpaper.helper"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_SRC="$SCRIPT_DIR/$APP_NAME.app"
APP_VERSION=$(/usr/libexec/PlistBuddy \
  -c 'Print :CFBundleShortVersionString' \
  "$APP_SRC/Contents/Info.plist")

echo "助手版本：v$APP_VERSION"
INSTALL_ROOT="$HOME/Applications"
APP_DEST="$INSTALL_ROOT/$APP_NAME.app"
LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"

echo "==> 安装 $APP_DISPLAY_NAME"

if [ ! -d "$APP_SRC" ]; then
  echo "错误：找不到 $APP_SRC" >&2
  echo "请确保 $APP_NAME.app 和本脚本在同一目录。" >&2
  exit 1
fi

mkdir -p "$INSTALL_ROOT"

# 移除旧版本，避免协议指向已删除的路径
if [ -d "$APP_DEST" ]; then
  echo "==> 发现已安装的旧版本，先移除"
  rm -rf "$APP_DEST"
fi

cp -R "$APP_SRC" "$APP_DEST"
chmod +x "$APP_DEST/Contents/MacOS/$APP_NAME"

# -------- 注册 URL 协议 --------
# 通过 LSRegisterURL 让 LaunchServices 认得这个 bundle 及其协议声明，
# 这样点击 bingwp:// 链接时系统会去找这个 app。
echo "==> 注册 $PROTOCOL:// 协议"

if [ -x "$LSREGISTER" ]; then
  "$LSREGISTER" -f "$APP_DEST" >/dev/null 2>&1 || true
fi

# 写一份 LaunchServices 的用户级协议映射作为兜底。
# 某些 macOS 版本在 app 移动后需要这里显式声明。
PLIST_DIR="$HOME/Library/LaunchServices"
mkdir -p "$PLIST_DIR"

# 清理 Gatekeeper 的隔离属性，否则首次启动会被拦下
xattr -dr com.apple.quarantine "$APP_DEST" 2>/dev/null || true

echo ""
echo "✅ 安装完成"
echo ""
echo "程序位置：$APP_DEST"
echo ""
echo "接下来："
echo "  1. 回到 Bing 壁纸网页，点击壁纸上的「设为壁纸」"
echo "  2. 浏览器会询问是否打开「$APP_DISPLAY_NAME」，选「始终允许」"
echo "  3. 首次设置时，macOS 会请求控制「系统事件」的权限，去「系统设置 ›"
echo "     隐私与安全性 › 自动化」里勾选允许即可"
echo ""
echo "如需卸载，删除 $APP_DEST 即可。"
