#!/usr/bin/env bash
#
# 构建 Bing 壁纸助手
#
#   ./build.sh            构建当前平台的二进制
#   ./build.sh all        构建 Windows + macOS（在任意平台都能跑，纯 Go 交叉编译）
#   ./build.sh win        只构建 Windows
#   ./build.sh mac        只构建 macOS
#
# 产物：
#   build/bingwp-windows-amd64.exe     Windows 主程序
#   build/BingWallpaperHelper.app      macOS 应用包
#   dist-installer/BingWallpaperHelper-Setup.exe   Windows 安装包（需要 NSIS）
#
# 此外会同步一份到站点的 public/download/ 目录，随网站一起发布，
# 用户直接在网页上点下载即可，不需要额外的 CDN。

set -euo pipefail

cd "$(dirname "$0")"

TARGET="${1:-auto}"
OUT_DIR="build"
INSTALLER_DIR="dist-installer"

# 站点静态资源目录（Vite 会原样复制到 dist/）
PUBLIC_DIR="../public/download"

mkdir -p "$OUT_DIR"

publish() {
  local file="$1"
  if [ ! -f "$file" ]; then
    return 0
  fi
  mkdir -p "$PUBLIC_DIR"
  cp "$file" "$PUBLIC_DIR/"
  echo "   -> $PUBLIC_DIR/$(basename "$file")"
}

build_windows() {
  echo "==> 构建 Windows (amd64)"
  GOOS=windows GOARCH=amd64 CGO_ENABLED=0 \
    go build -trimpath -ldflags "-H windowsgui -s -w" \
    -o "$OUT_DIR/bingwp-windows-amd64.exe" .
  echo "   $OUT_DIR/bingwp-windows-amd64.exe"
}

build_macos() {
  echo "==> 构建 macOS (universal)"

  # 分别在 amd64 和 arm64 上编译，再用 lipo 合并成通用二进制。
  # 这样 Intel 和 Apple Silicon 都能原生运行。
  GOOS=darwin GOARCH=amd64 CGO_ENABLED=0 \
    go build -trimpath -ldflags "-s -w" \
    -o "$OUT_DIR/bingwp-darwin-amd64" .

  GOOS=darwin GOARCH=arm64 CGO_ENABLED=0 \
    go build -trimpath -ldflags "-s -w" \
    -o "$OUT_DIR/bingwp-darwin-arm64" .

  APP="$OUT_DIR/BingWallpaperHelper.app"
  rm -rf "$APP"
  mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

  if command -v lipo >/dev/null 2>&1; then
    lipo -create -output "$APP/Contents/MacOS/BingWallpaperHelper" \
      "$OUT_DIR/bingwp-darwin-amd64" "$OUT_DIR/bingwp-darwin-arm64"
  else
    # 非 macOS 环境没有 lipo，退化为只放 arm64（Apple Silicon 占绝大多数）
    echo "   注意：没有 lipo，只打包 arm64 版本"
    cp "$OUT_DIR/bingwp-darwin-arm64" "$APP/Contents/MacOS/BingWallpaperHelper"
  fi

  chmod +x "$APP/Contents/MacOS/BingWallpaperHelper"
  cp installer/Info.plist "$APP/Contents/Info.plist"
  cp installer/install-macos.command "$OUT_DIR/install-macos.command"
  chmod +x "$OUT_DIR/install-macos.command"

  echo "   $APP"
}

build_windows_installer() {
  local nsis
  nsis="$(command -v makensis || true)"

  if [ -z "$nsis" ]; then
    # electron-builder 的缓存里常带一份可用的 NSIS
    for candidate in \
      "$HOME/AppData/Local/electron-builder/Cache/nsis/nsis-3.0.4.1/Bin/makensis.exe" \
      "/c/Program Files (x86)/NSIS/makensis.exe" \
      "/c/Program Files/NSIS/makensis.exe"; do
      if [ -x "$candidate" ]; then
        nsis="$candidate"
        break
      fi
    done
  fi

  if [ -z "$nsis" ]; then
    echo "!! 未找到 makensis，跳过安装包生成。"
    echo "   安装 NSIS 后重新运行：https://nsis.sourceforge.io/"
    return 0
  fi

  mkdir -p "$INSTALLER_DIR"
  echo "==> 生成 Windows 安装包"
  ( cd installer && "$nsis" -V2 windows.nsi )
  echo "   $INSTALLER_DIR/BingWallpaperHelper-Setup.exe"
  publish "$INSTALLER_DIR/BingWallpaperHelper-Setup.exe"
}

# macOS 分发包：把 .app 和安装脚本压成一个 zip
package_macos() {
  local zip="$OUT_DIR/BingWallpaperHelper-mac.zip"

  if [ ! -d "$OUT_DIR/BingWallpaperHelper.app" ]; then
    return 0
  fi

  echo "==> 打包 macOS 分发包"
  rm -f "$zip"
  ( cd "$OUT_DIR" && zip -qry "BingWallpaperHelper-mac.zip" \
      "BingWallpaperHelper.app" "install-macos.command" )
  echo "   $zip"
  publish "$zip"
}

case "$TARGET" in
  win)
    build_windows
    build_windows_installer
    ;;
  mac)
    build_macos
    package_macos
    ;;
  all)
    build_windows
    build_windows_installer
    build_macos
    package_macos
    ;;
  auto)
    case "$(uname -s)" in
      MINGW*|MSYS*|CYGWIN*)
        build_windows
        build_windows_installer
        ;;
      Darwin)
        build_macos
        package_macos
        ;;
      *)
        echo "未知平台，请显式指定 win / mac / all" >&2
        exit 1
        ;;
    esac
    ;;
  *)
    echo "用法: $0 [auto|win|mac|all]" >&2
    exit 1
    ;;
esac

echo ""
echo "完成。"
