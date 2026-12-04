package cn.bansui.bingwallpaper

import android.app.WallpaperManager
import android.os.Build
import android.util.Log
import com.getcapacitor.*
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import android.graphics.BitmapFactory

@CapacitorPlugin(name = "NativeWallpaper")
class NativeWallpaperPlugin : Plugin() {

    private val executor = Executors.newSingleThreadExecutor()

    @PluginMethod
    fun setWallpaper(call: PluginCall) {
        var downloadedFile: File? = null
        val array = call.getArray("sources")
        val target = call.getString("target", "home") ?: "home"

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
                    try {
                        val file = downloadImage(source)
                        downloadedFile = file
                        applyWallpaper(file, target)
                        success = true
                        break
                    } catch (e: Exception) {
                        lastError = e
                        Log.w("NativeWallpaper", "图片源失败", e)
                    }
                }

                if (!success) {
                    throw lastError ?: Exception("壁纸设置失败")
                }

                val result = JSObject()
                result.put("success", true)
                result.put("target", target)

                call.resolve(result)

            } catch (e: Exception) {
                call.reject("设置壁纸失败：${e.message}")
            }
        }
    }

    private fun downloadImage(source: String): File {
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

    private fun applyWallpaper(file: File, target: String) {
        val manager = WallpaperManager.getInstance(context)

        val flags = when (target) {
            "home" -> WallpaperManager.FLAG_SYSTEM
            "lock" -> WallpaperManager.FLAG_LOCK
            else -> WallpaperManager.FLAG_SYSTEM or
                    WallpaperManager.FLAG_LOCK
        }

        FileInputStream(file).use { input ->
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                manager.setStream(input, null, true, flags)
            } else {
                require(target == "home") {
                    "当前 Android 版本不支持单独设置锁屏"
                }
                manager.setStream(input)
            }
        }
    }
}