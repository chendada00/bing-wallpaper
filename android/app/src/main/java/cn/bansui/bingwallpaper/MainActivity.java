package cn.bansui.bingwallpaper;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeWallpaperPlugin.class);
        super.onCreate(savedInstanceState);
    }
}