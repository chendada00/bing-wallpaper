package cn.bansui.bingwallpaper

import android.app.WallpaperManager
import android.content.Context
import android.content.res.Configuration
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
        val desktopRatio = call.getDouble("desktopRatio") ?: 0.0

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
                            desktopRatio,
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
     * 桌面壁纸使用 desktopRatio（系统会留出滚动空间），
     * 锁屏使用 screenRatio，这样预览与实际效果尽量一致。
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

        var sampleSize = 1
        val maxDimension = 2048
        while (
            cropWidth / sampleSize > maxDimension ||
            cropHeight / sampleSize > maxDimension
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

    private fun applyWallpaper(
        file: File,
        target: String,
        focusX: Double,
        focusY: Double,
        screenRatio: Double,
        desktopRatio: Double,
        tempFiles: MutableList<File>
    ) {
        val manager = WallpaperManager.getInstance(context)

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) {
            require(target == "home") {
                "当前 Android 版本不支持单独设置锁屏"
            }

            val cropped = cropToRatio(
                file,
                desktopRatio,
                focusX,
                focusY,
                tempFiles
            )
            FileInputStream(cropped).use { input ->
                manager.setStream(input)
            }
            return
        }

        if (target == "lock" || target == "both") {
            val cropped = cropToRatio(
                file,
                screenRatio,
                focusX,
                focusY,
                tempFiles
            )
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
            val cropped = cropToRatio(
                file,
                desktopRatio,
                focusX,
                focusY,
                tempFiles
            )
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
