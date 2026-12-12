package cn.bansui.bingwallpaper;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeWallpaperPlugin.class);
        registerPlugin(NativeDownloadPlugin.class);
        super.onCreate(savedInstanceState);

        /*
         * 沉浸式系统栏：页面延伸到屏幕底部，系统只保留浮在内容之上的小白条，
         * 不再在手势条区域铺一条不透明的浅色/深色横带。
         * targetSdk 36 已强制 edge-to-edge，这两个 color 调用主要用于兼容旧机型。
         */
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // API 29+ 会给透明导航栏自动叠一层对比度遮罩，正是那条"白色横条"的来源
            getWindow().setNavigationBarContrastEnforced(false);
        }
    }
}