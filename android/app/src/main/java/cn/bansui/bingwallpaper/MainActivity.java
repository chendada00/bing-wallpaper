package cn.bansui.bingwallpaper;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "WallpaperLifecycle";
    private Configuration lastConfiguration;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeWallpaperPlugin.class);
        registerPlugin(NativeDownloadPlugin.class);
        super.onCreate(savedInstanceState);
        lastConfiguration = new Configuration(getResources().getConfiguration());
        Log.i(TAG, "onCreate pid=" + android.os.Process.myPid()
                + " instance=" + Integer.toHexString(System.identityHashCode(this))
                + " restored=" + (savedInstanceState != null));

        /*
         * 沉浸式系统栏：页面延伸到屏幕底部，系统只保留浮在内容之上的小白条，
         * 不再在手势条区域铺一条不透明的浅色/深色横带。
         * targetSdk 36 已强制 edge-to-edge，这两个 color 调用主要用于兼容旧机型。
         */
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);

        // 与 CSS 浅色底色一致，避免 WebView 局部重绘时闪出默认白色。
        // 后续主题变化由 NativeWallpaper.setWebViewBackground 同步。
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(Color.rgb(247, 247, 247));
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // API 29+ 会给透明导航栏自动叠一层对比度遮罩，正是那条"白色横条"的来源
            getWindow().setNavigationBarContrastEnforced(false);
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        int changes = lastConfiguration.diff(newConfig);
        Log.i(TAG, "onConfigurationChanged diff=0x"
                + Integer.toHexString(changes)
                + " pid=" + android.os.Process.myPid());
        lastConfiguration.setTo(newConfig);
        super.onConfigurationChanged(newConfig);

        // 保留同一个 WebView 实例，仅重绘布局，不重新加载页面。
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().invalidate();
        }
    }

    @Override
    public void onDestroy() {
        Log.i(TAG, "onDestroy pid=" + android.os.Process.myPid()
                + " instance=" + Integer.toHexString(System.identityHashCode(this))
                + " changingConfigurations=" + isChangingConfigurations());
        super.onDestroy();
    }
}