
#!/usr/bin/env bash
#
# 构建 Bing 壁纸助手
#
# 用法：
#   ./build.sh            构建当前平台
#   ./build.sh all        构建 Windows + macOS
#   ./build.sh win        只构建 Windows
#   ./build.sh mac        只构建 macOS
#
# 版本号：
#   优先读取环境变量 APP_VERSION
#   未指定时读取 VERSION 文件
#
# 产物：
#   build/bingwp-windows-amd64.exe
#   build/BingWallpaperHelper.app
#   build/BingWallpaperHelper-mac.zip
#   dist-installer/BingWallpaperHelper-Setup.exe

set -euo pipefail

cd "$(dirname "$0")"

TARGET="${1:-auto}"
OUT_DIR="build"
INSTALLER_DIR="dist-installer"
PUBLIC_DIR="../public/download"

APP_VERSION="${APP_VERSION:-$(cat VERSION 2>/dev/null || printf '1.0.0')}"

if [[ ! "$APP_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "错误：版本号格式不正确：$APP_VERSION" >&2
  exit 1
fi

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
  echo "==> 版本：$APP_VERSION"

  GOOS=windows GOARCH=amd64 CGO_ENABLED=0 \
    go build -trimpath \
    -ldflags "-H windowsgui -s -w" \
    -o "$OUT_DIR/bingwp-windows-amd64.exe" .

  echo "   $OUT_DIR/bingwp-windows-amd64.exe"
}

build_macos() {
  echo "==> 构建 macOS universal"
  echo "==> 版本：$APP_VERSION"

  GOOS=darwin GOARCH=amd64 CGO_ENABLED=0 \
    go build -trimpath \
    -ldflags "-s -w" \
    -o "$OUT_DIR/bingwp-darwin-amd64" .

  GOOS=darwin GOARCH=arm64 CGO_ENABLED=0 \
    go build -trimpath \
    -ldflags "-s -w" \
    -o "$OUT_DIR/bingwp-darwin-arm64" .

  APP="$OUT_DIR/BingWallpaperHelper.app"

  rm -rf "$APP"

  mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

  if command -v lipo >/dev/null 2>&1; then
    lipo -create \
      -output "$APP/Contents/MacOS/BingWallpaperHelper" \
      "$OUT_DIR/bingwp-darwin-amd64" \
      "$OUT_DIR/bingwp-darwin-arm64"
  else
    echo "注意：没有 lipo，只打包 arm64 版本"
    cp "$OUT_DIR/bingwp-darwin-arm64" \
      "$APP/Contents/MacOS/BingWallpaperHelper"
  fi

  chmod +x "$APP/Contents/MacOS/BingWallpaperHelper"

  # 将版本号写入 macOS 应用信息
  sed "s/__APP_VERSION__/${APP_VERSION}/g" \
    installer/Info.plist \
    > "$APP/Contents/Info.plist"

  cp installer/install-macos.command "$OUT_DIR/install-macos.command"
  chmod +x "$OUT_DIR/install-macos.command"

  echo "   $APP"
}

build_windows_installer() {
  local nsis

  nsis="$(command -v makensis || true)"

  if [ -z "$nsis" ]; then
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
    echo "错误：未找到 makensis，无法生成 Windows 安装包。" >&2
    exit 1
  fi

  mkdir -p "$INSTALLER_DIR"

  echo "==> 生成 Windows 安装包"
  echo "==> 版本：$APP_VERSION"

  (
    cd installer
    "$nsis" -V2 "-DAPP_VERSION=$APP_VERSION" windows.nsi
  )

  echo "   $INSTALLER_DIR/BingWallpaperHelper-Setup.exe"

  publish "$INSTALLER_DIR/BingWallpaperHelper-Setup.exe"
}

package_macos() {
  local zip="$OUT_DIR/BingWallpaperHelper-mac.zip"

  if [ ! -d "$OUT_DIR/BingWallpaperHelper.app" ]; then
    return 0
  fi

  echo "==> 打包 macOS 分发包"

  rm -f "$zip"

  (
    cd "$OUT_DIR"
    zip -qry "BingWallpaperHelper-mac.zip" \
      "BingWallpaperHelper.app" \
      "install-macos.command"
  )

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
echo "构建完成，版本：$APP_VERSION"
