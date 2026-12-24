
#!/usr/bin/env bash
#
# Bing 壁纸助手构建脚本
#
# 用法：
#   ./build.sh win
#   ./build.sh mac
#   ./build.sh all
#
# 版本号：
#   优先读取 APP_VERSION
#   否则读取 VERSION

set -euo pipefail

cd "$(dirname "$0")"

TARGET="${1:-auto}"

OUT_DIR="build"
INSTALLER_DIR="dist-installer"

APP_VERSION="${APP_VERSION:-$(cat VERSION 2>/dev/null || printf '1.0.0')}"

if [[ ! "$APP_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "错误：版本号格式不正确：$APP_VERSION" >&2
  exit 1
fi

WINDOWS_INSTALLER="$INSTALLER_DIR/BingWallpaperHelper-Setup-v${APP_VERSION}.exe"
MACOS_PACKAGE="$OUT_DIR/BingWallpaperHelper-mac-v${APP_VERSION}.zip"

mkdir -p "$OUT_DIR"

build_windows() {
  echo "==> 构建 Windows amd64"
  echo "==> 版本：v$APP_VERSION"

  GOOS=windows GOARCH=amd64 CGO_ENABLED=0 \
    go build -trimpath \
    -ldflags "-H windowsgui -s -w -X main.releaseVersion=${APP_VERSION}" \
    -o "$OUT_DIR/bingwp-windows-amd64.exe" .

  echo "Windows 主程序构建完成"
}

build_macos() {
  echo "==> 构建 macOS universal"
  echo "==> 版本：v$APP_VERSION"

  GOOS=darwin GOARCH=amd64 CGO_ENABLED=0 \
    go build -trimpath \
    -ldflags "-s -w -X main.releaseVersion=${APP_VERSION}" \
    -o "$OUT_DIR/bingwp-darwin-amd64" .

  GOOS=darwin GOARCH=arm64 CGO_ENABLED=0 \
    go build -trimpath \
    -ldflags "-s -w -X main.releaseVersion=${APP_VERSION}" \
    -o "$OUT_DIR/bingwp-darwin-arm64" .

  APP="$OUT_DIR/BingWallpaperHelper.app"

  rm -rf "$APP"

  mkdir -p "$APP/Contents/MacOS"

  if ! command -v lipo >/dev/null 2>&1; then
    echo "错误：当前环境缺少 lipo，无法构建 macOS 通用包" >&2
    exit 1
  fi

  lipo -create \
    -output "$APP/Contents/MacOS/BingWallpaperHelper" \
    "$OUT_DIR/bingwp-darwin-amd64" \
    "$OUT_DIR/bingwp-darwin-arm64"

  chmod +x "$APP/Contents/MacOS/BingWallpaperHelper"

  sed "s/__APP_VERSION__/${APP_VERSION}/g" \
    installer/Info.plist \
    > "$APP/Contents/Info.plist"

  cp installer/install-macos.command "$OUT_DIR/install-macos.command"
  chmod +x "$OUT_DIR/install-macos.command"

  echo "macOS App 构建完成"
}

build_windows_installer() {
  local nsis

  nsis="$(command -v makensis || true)"

  if [ -z "$nsis" ]; then
    for candidate in \
      "/c/Program Files (x86)/NSIS/makensis.exe" \
      "/c/Program Files/NSIS/makensis.exe"; do

      if [ -x "$candidate" ]; then
        nsis="$candidate"
        break
      fi
    done
  fi

  if [ -z "$nsis" ]; then
    echo "错误：未找到 NSIS makensis" >&2
    exit 1
  fi

  mkdir -p "$INSTALLER_DIR"

  echo "==> 生成 Windows 安装程序"
  echo "==> 文件：$WINDOWS_INSTALLER"

  (
    cd installer
    "$nsis" -V2 "-DAPP_VERSION=$APP_VERSION" windows.nsi
  )

  if [ ! -f "$WINDOWS_INSTALLER" ]; then
    echo "错误：Windows 安装包没有生成" >&2
    exit 1
  fi
}

package_macos() {
  if [ ! -d "$OUT_DIR/BingWallpaperHelper.app" ]; then
    echo "错误：找不到 macOS App" >&2
    exit 1
  fi

  echo "==> 打包 macOS 安装包"
  echo "==> 文件：$MACOS_PACKAGE"

  rm -f "$MACOS_PACKAGE"

  (
    cd "$OUT_DIR"
    zip -qry "$(basename "$MACOS_PACKAGE")" \
      "BingWallpaperHelper.app" \
      "install-macos.command"
  )

  if [ ! -f "$MACOS_PACKAGE" ]; then
    echo "错误：macOS ZIP 没有生成" >&2
    exit 1
  fi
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
        echo "未知平台，请指定 win / mac / all" >&2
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
echo "构建完成：v$APP_VERSION"
