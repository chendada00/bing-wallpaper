package cn.bansui.bingwallpaper

import android.app.WallpaperManager
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapRegionDecoder
import android.graphics.Rect
import android.os.Build
import android.util.DisplayMetrics
import android.util.Log
import android.view.WindowManager
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import kotlin.math.roundToInt

@CapacitorPlugin(name = "NativeWallpaper")
class NativeWallpaperPlugin : Plugin() {

    private val executor = Executors.newSingleThreadExecutor()

    /**
     * 读取设备形态与屏幕比例，供前端决定手机 / 平板边框与裁剪比例。
     *
     * - deviceType: phone | tablet，按 smallestScreenWidthDp >= 600 判断
     * - orientation: portrait | landscape
     * - screenRatio / desktopRatio: 宽 / 高
     */
    @Suppress("DEPRECATION")
    @PluginMethod
    fun setWebViewBackground(call: PluginCall) {
        val color = call.getString("color") ?: "#f7f7f7"
        if (!Regex("^#[0-9a-fA-F]{6}$").matches(color)) {
            call.reject("背景颜色格式不合法")
            return
        }
        activity.runOnUiThread {
            getBridge().getWebView().setBackgroundColor(Color.parseColor(color))
            call.resolve()
        }
    }

    @PluginMethod
    fun getDeviceInfo(call: PluginCall) {
        try {
            val result = JSObject()

            val config = context.resources.configuration
            val isTablet = config.smallestScreenWidthDp >= 600
            val isLandscape =
                config.orientation == Configuration.ORIENTATION_LANDSCAPE

            result.put("deviceType", if (isTablet) "tablet" else "phone")
            result.put(
                "orientation",
                if (isLandscape) "landscape" else "portrait"
            )
            result.put("smallestScreenWidthDp", config.smallestScreenWidthDp)

            val metrics = DisplayMetrics()
            val windowManager = context.getSystemService(
                Context.WINDOW_SERVICE
            ) as WindowManager
            windowManager.defaultDisplay.getRealMetrics(metrics)

            val width = metrics.widthPixels.coerceAtLeast(1)
            val height = metrics.heightPixels.coerceAtLeast(1)

            result.put("screenWidth", width)
            result.put("screenHeight", height)
            result.put("screenRatio", width.toDouble() / height)

            val manager = WallpaperManager.getInstance(context)
            val desiredWidth =
                manager.desiredMinimumWidth.coerceAtLeast(width)
            val desiredHeight =
                manager.desiredMinimumHeight.coerceAtLeast(height)

            result.put("desktopWidth", desiredWidth)
            result.put("desktopHeight", desiredHeight)
            result.put(
                "desktopRatio",
                desiredWidth.toDouble() / desiredHeight
            )

            call.resolve(result)
        } catch (e: Exception) {
            Log.w("NativeWallpaper", "读取设备信息失败", e)
            call.reject("读取设备信息失败：${e.message}")
        }
    }

    @PluginMethod
    fun setWallpaper(call: PluginCall) {
        val tempFiles = mutableListOf<File>()
        val array = call.getArray("sources")
        val target = call.getString("target", "home") ?: "home"

        // 焦点与比例：前端拖动图片后传入，0~1；缺省居中
        val focusX = call.getDouble("focusX") ?: 0.5
        val focusY = call.getDouble("focusY") ?: 0.5
        val screenRatio = call.getDouble("screenRatio") ?: 0.0

        if (array == null || array.length() == 0) {
            call.reject("没有可用的壁纸地址")
            return
        }

        if (target !in setOf("home", "lock", "both")) {
            call.reject("不支持的壁纸类型")
            return
        }

        val sources = (0 until array.length()).mapNotNull {
            array.optString(it).takeIf(String::isNotBlank)
        }

        executor.execute {
            try {
                var lastError: Exception? = null
                var success = false

                for (source in sources) {
                    val downloaded = try {
                        downloadImage(source, tempFiles)
                    } catch (e: Exception) {
                        lastError = e
                        Log.w("NativeWallpaper", "图片源失败", e)
                        null
                    }

                    if (downloaded == null) continue

                    try {
                        applyWallpaper(
                            downloaded,
                            target,
                            focusX,
                            focusY,
                            screenRatio,
                            tempFiles
                        )
                        success = true
                        break
                    } catch (e: Exception) {
                        lastError = e
                        Log.w("NativeWallpaper", "应用壁纸失败", e)
                    }
                }

                if (!success) {
                    throw lastError ?: Exception("壁纸设置失败")
                }

                val result = JSObject()
                result.put("success", true)
                result.put("target", target)
                result.put("cropped", true)

                call.resolve(result)
            } catch (e: Exception) {
                call.reject("设置壁纸失败：${e.message}")
            } finally {
                tempFiles.forEach { it.delete() }
            }
        }
    }

    private fun downloadImage(
        source: String,
        tempFiles: MutableList<File>
    ): File {
        val url = URL(source)

        require(url.protocol == "https") {
            "只允许 HTTPS 图片地址"
        }

        val connection =
            url.openConnection() as HttpURLConnection

        connection.connectTimeout = 15000
        connection.readTimeout = 90000
        connection.instanceFollowRedirects = true

        try {
            connection.connect()

            require(connection.responseCode == 200) {
                "图片下载失败：HTTP ${connection.responseCode}"
            }
            val contentType = connection.contentType
                ?.substringBefore(";")
                ?.trim()
                ?.lowercase()

            require(
                contentType == null ||
                contentType.startsWith("image/")
            ) {
                "服务器返回的内容不是图片"
            }

            require(connection.url.protocol == "https") {
                "图片重定向到了非 HTTPS 地址"
            }

            val file = File(
                context.cacheDir,
                "wallpaper-${System.currentTimeMillis()}.jpg"
            )
            tempFiles.add(file)

            connection.inputStream.use { input ->
                FileOutputStream(file).use { output ->
                    val buffer = ByteArray(8192)
                    var total = 0L

                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break

                        total += count

                        require(total <= 40L * 1024 * 1024) {
                            "图片超过 40 MB"
                        }

                        output.write(buffer, 0, count)
                    }
                }
            }

            require(file.length() > 0) {
                "图片文件为空"
            }
            val options = BitmapFactory.Options().apply {
                inJustDecodeBounds = true
            }

            BitmapFactory.decodeFile(file.absolutePath, options)

            require(
                options.outWidth > 0 &&
                options.outHeight > 0
            ) {
                "下载的文件不是有效图片"
            }

            return file
        } finally {
            connection.disconnect()
        }
    }

    /**
     * 按目标比例与焦点裁图，避免系统再做中心裁剪而丢掉用户选中的区域。
     *
     * 桌面与锁屏统一使用 screenRatio（当前屏幕真实比例），与 App 内预览框
     * 的比例、拖动焦点的语义完全一致，保证「所见即所得」。
     */
    private fun cropToRatio(
        source: File,
        ratio: Double,
        focusX: Double,
        focusY: Double,
        tempFiles: MutableList<File>
    ): File {
        if (ratio <= 0.0 || ratio.isNaN()) {
            return source
        }

        val bounds = BitmapFactory.Options().apply {
            inJustDecodeBounds = true
        }
        BitmapFactory.decodeFile(source.absolutePath, bounds)

        val sourceWidth = bounds.outWidth
        val sourceHeight = bounds.outHeight

        require(sourceWidth > 0 && sourceHeight > 0) {
            "图片解码失败"
        }

        val cropWidth: Int
        val cropHeight: Int

        if (sourceWidth.toDouble() / sourceHeight > ratio) {
            cropHeight = sourceHeight
            cropWidth = (sourceHeight * ratio).roundToInt()
                .coerceIn(1, sourceWidth)
        } else {
            cropWidth = sourceWidth
            cropHeight = (sourceWidth / ratio).roundToInt()
                .coerceIn(1, sourceHeight)
        }

        val maxOffsetX = sourceWidth - cropWidth
        val maxOffsetY = sourceHeight - cropHeight

        val left = (maxOffsetX * focusX.coerceIn(0.0, 1.0)).roundToInt()
        val top = (maxOffsetY * focusY.coerceIn(0.0, 1.0)).roundToInt()

        /*
         * 壁纸最终只需覆盖一屏，输出不超过真实屏幕像素总数即可。
         * 不按更大的固定尺寸解码：设置壁纸时系统服务也会解码同一张图，
         * App 侧少占几十 MB 堆内存，才能降低 WebView 进程被回收的概率。
         */
        val metrics = DisplayMetrics()
        val windowManager = context.getSystemService(
            Context.WINDOW_SERVICE
        ) as WindowManager
        windowManager.defaultDisplay.getRealMetrics(metrics)

        val screenPixels =
            metrics.widthPixels.coerceAtLeast(1).toLong() *
                metrics.heightPixels.coerceAtLeast(1).toLong()

        var sampleSize = 1
        while (
            cropWidth.toLong() / sampleSize *
                (cropHeight / sampleSize) > screenPixels
        ) {
            sampleSize *= 2
        }

        /*
         * 只解码目标裁剪区域，不要「整张 4K 图 + 再复制一份裁剪图」。
         * 设置壁纸时系统壁纸服务也在解码同一张图，App 侧峰值内存过高会被系统回收，
         * 回到前台后 WebView 重新加载，看起来就像 App 重启了一次。
         */
        val decoder = BitmapRegionDecoder.newInstance(
            source.absolutePath,
            false
        ) ?: throw Exception("图片解码失败")

        val bitmap = try {
            decoder.decodeRegion(
                Rect(left, top, left + cropWidth, top + cropHeight),
                BitmapFactory.Options().apply {
                    inSampleSize = sampleSize
                }
            ) ?: throw Exception("图片裁切失败")
        } finally {
            decoder.recycle()
        }

        try {
            val outFile = File(
                context.cacheDir,
                "wallpaper-crop-${System.currentTimeMillis()}.jpg"
            )
            tempFiles.add(outFile)

            FileOutputStream(outFile).use { output ->
                bitmap.compress(
                    Bitmap.CompressFormat.JPEG,
                    92,
                    output
                )
            }

            return outFile
        } finally {
            bitmap.recycle()
        }
    }

    /**
     * 应用壁纸。
     *
     * 桌面与锁屏统一裁剪到 screenRatio，并在设置前把启动器申请的壁纸
     * 「虚拟画布」收敛到真实屏幕尺寸。启动器为视差滚动申请的画布通常
     * 是 1~2 倍屏幕宽，系统会把壁纸放大后只显示中间一屏，这正是
     * 「在 App 里拖好的位置，设置到桌面却被放大」的根因。
     */
    @Suppress("DEPRECATION")
    private fun applyWallpaper(
        file: File,
        target: String,
        focusX: Double,
        focusY: Double,
        screenRatio: Double,
        tempFiles: MutableList<File>
    ) {
        val manager = WallpaperManager.getInstance(context)

        val metrics = DisplayMetrics()
        val windowManager = context.getSystemService(
            Context.WINDOW_SERVICE
        ) as WindowManager
        windowManager.defaultDisplay.getRealMetrics(metrics)

        val screenWidth = metrics.widthPixels.coerceAtLeast(1)
        val screenHeight = metrics.heightPixels.coerceAtLeast(1)

        /*
         * 去掉启动器的横向滚动留白，让系统不再二次放大壁纸。
         * 少数启动器可能忽略该建议，但屏幕比例裁剪已保证焦点一致，
         * 不会再出现「预览与桌面比例不同」导致的额外错位。
         */
        try {
            manager.suggestDesiredDimensions(screenWidth, screenHeight)
        } catch (e: Exception) {
            Log.w(
                "NativeWallpaper",
                "设置壁纸期望尺寸失败，继续按屏幕比例裁剪",
                e
            )
        }

        // 只裁剪一次，桌面与锁屏复用同一份结果，减少解码次数与内存峰值
        val cropped = cropToRatio(
            file,
            if (screenRatio > 0.0 && !screenRatio.isNaN()) {
                screenRatio
            } else {
                screenWidth.toDouble() / screenHeight
            },
            focusX,
            focusY,
            tempFiles
        )

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) {
            require(target == "home") {
                "当前 Android 版本不支持单独设置锁屏"
            }

            FileInputStream(cropped).use { input ->
                manager.setStream(input)
            }
            return
        }

        if (target == "lock" || target == "both") {
            FileInputStream(cropped).use { input ->
                manager.setStream(
                    input,
                    null,
                    true,
                    WallpaperManager.FLAG_LOCK
                )
            }
        }

        if (target == "home" || target == "both") {
            FileInputStream(cropped).use { input ->
                manager.setStream(
                    input,
                    null,
                    true,
                    WallpaperManager.FLAG_SYSTEM
                )
            }
        }
    }
}
