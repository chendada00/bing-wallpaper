#!/usr/bin/env node
'use strict';

// 本地测试 APK：构建前端 -> 同步 Capacitor -> assembleDebug。
// 测试包使用 cn.bansui.bingwallpaper.debug，可与正式签名版共存。
// 不需要 release keystore，也不需要填写任何签名环境变量。
const { spawnSync } = require('node:child_process');
const { copyFileSync, existsSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';

function run(command, args, cwd = root) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: isWindows
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

if (!existsSync(path.join(root, 'node_modules'))) {
  console.error('缺少依赖，请先在项目目录执行一次 npm ci。');
  process.exit(1);
}

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor < 24) {
  console.warn(
    `[提示] 当前 Node ${process.version} 低于 Capacitor 9 官方要求的 24，` +
    '将通过其已安装的 CLI 入口继续同步；如此次同步失败，请切换到 Node 24。'
  );
}

run(isWindows ? 'npm.cmd' : 'npm', ['run', 'build:android']);

// 直接调用本地 Capacitor CLI，兼容本机 Node 22；Node 24+ 同样可用。
process.chdir(root);
process.argv = [process.execPath, 'capacitor', 'sync', 'android'];
const capacitor = require(path.join(root, 'node_modules/@capacitor/cli/dist/index.js'));

async function main() {
  await capacitor.run();

  // Capacitor 的异步命令由事件循环维持；等待其全部网络/文件任务结束后再打包。
  await new Promise((resolve) => process.once('beforeExit', resolve));

  const androidDir = path.join(root, 'android');
  const gradlew = path.join(androidDir, isWindows ? 'gradlew.bat' : 'gradlew');
  run(gradlew, ['-PwallpaperTestPackage=true', 'assembleDebug'], androidDir);

  const apk = path.join(androidDir, 'app/build/outputs/apk/debug/app-debug.apk');
  const deliverable = path.join(root, 'BingWallpaper-测试版.apk');
  copyFileSync(apk, deliverable);
  console.log(`\n测试 APK 已生成：${deliverable}`);
  console.log('包名：cn.bansui.bingwallpaper.debug（可与正式版共存）');
}

main().catch((error) => {
  console.error('打包失败：', error);
  process.exit(1);
});
