import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cn.bansui.bingwallpaper',
  appName: 'Bing Wallpaper',
  webDir: 'dist',
  plugins: {
    SystemBars: {
      // 把窗口 inset 交给 CSS 处理，页面才能延伸到系统手势条下方
      insetsHandling: 'css',
      // 与 index.html 的 viewport-fit=cover 保持一致，避免首帧布局抖动
      initialViewportFitValueHint: 'cover'
    }
  }
};

export default config;
