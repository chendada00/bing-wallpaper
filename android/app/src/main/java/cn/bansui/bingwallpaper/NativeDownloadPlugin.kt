package cn.bansui.bingwallpaper

import android.Manifest
import android.app.DownloadManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

/**
 * 在 Android App 内把 WebView 中的 Blob 真正保存到「下载 / BingWallpaper」目录。
 *
 * WebView 里的 a[download] + blob: 不会落盘，必须由原生层写入。
 * 数据分块传输，避免大 ZIP 一次性经过 JS Bridge 导致内存过高。
 */
@CapacitorPlugin(
    name = "NativeDownload",
    permissions = arrayOf(
        Permission(
            strings = arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE),
            alias = "storage"
        )
    )
)
class NativeDownloadPlugin : Plugin() {

    private data class SaveSession(
        val file: File,
        val name: String,
        val mimeType: String
    )

    private val sessions = ConcurrentHashMap<String, SaveSession>()
    private val executor = Executors.newSingleThreadExecutor()

    /** 实际写入路径，用于 MediaStore 与系统下载任务 */
    private val downloadLocation =
        "${Environment.DIRECTORY_DOWNLOADS}/BingWallpaper"

    /** 面向用户的目录说明 */
    private val downloadLocationLabel = "下载 / BingWallpaper"

    /**
     * 调用系统 DownloadManager 下载线上文件。
     *
     * 相比 WebView 内 fetch + Blob 分块写入，系统下载有真实下载记录：
     * 通知栏显示进度、完成后可在系统「下载 / 文件」中找到，
     * 也不占用 WebView 内存。用于下载原图与 APK 更新包。
     */
    @Suppress("DEPRECATION")
    @PluginMethod
    fun downloadUrl(call: PluginCall) {
        val urlString = call.getString("url")?.trim().orEmpty()
        val name = call.getString("name")?.trim().orEmpty()

        if (urlString.isEmpty() || name.isEmpty()) {
            call.reject("缺少下载地址或文件名")
            return
        }

        val uri = try {
            Uri.parse(urlString)
        } catch (e: Exception) {
            null
        }

        if (uri == null || !"https".equals(uri.scheme, ignoreCase = true)) {
            call.reject("只允许 HTTPS 下载地址")
            return
        }

        if (
            name.contains("/") ||
            name.contains("\\") ||
            name == "." ||
            name == ".."
        ) {
            call.reject("文件名不合法")
            return
        }

        try {
            val manager = context.getSystemService(
                Context.DOWNLOAD_SERVICE
            ) as DownloadManager

            val mimeType =
                call.getString("mimeType")?.takeIf { it.isNotBlank() }
                    ?: "application/octet-stream"
            val title =
                call.getString("title")?.takeIf { it.isNotBlank() }
                    ?: name
            val description =
                call.getString("description")?.takeIf { it.isNotBlank() }
                    ?: "保存到 $downloadLocationLabel"

            val request = DownloadManager.Request(uri).apply {
                setTitle(title)
                setDescription(description)
                setMimeType(mimeType)
                // 进度与完成通知由系统接管，用户可在通知栏直接打开
                setNotificationVisibility(
                    DownloadManager.Request
                        .VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                )
                setDestinationInExternalPublicDir(
                    Environment.DIRECTORY_DOWNLOADS,
                    "BingWallpaper/$name"
                )
                setAllowedOverRoaming(true)
                if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
                    allowScanningByMediaScanner()
                }
            }

            val downloadId = manager.enqueue(request)

            val result = JSObject()
            result.put("success", true)
            result.put("downloadId", downloadId)
            result.put("name", name)
            result.put("location", downloadLocationLabel)
            result.put("viaSystemDownload", true)
            call.resolve(result)
        } catch (e: Exception) {
            call.reject("无法创建系统下载任务：${e.message}")
        }
    }

    /** 打开系统「下载」列表，方便用户找到刚下载的文件 */
    @PluginMethod
    fun openDownloads(call: PluginCall) {
        try {
            val intent = Intent(
                DownloadManager.ACTION_VIEW_DOWNLOADS
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("无法打开系统下载列表：${e.message}")
        }
    }

    @PluginMethod
    fun beginSave(call: PluginCall) {
        val name = call.getString("name")?.trim().orEmpty()
        if (name.isEmpty()) {
            call.reject("缺少文件名")
            return
        }
        if (name.contains("/") || name.contains("\\") || name == "." || name == "..") {
            call.reject("文件名不合法")
            return
        }

        val id = UUID.randomUUID().toString()
        val tempFile = File(context.cacheDir, "native-download-$id.tmp")
        sessions[id] = SaveSession(
            file = tempFile,
            name = name,
            mimeType = call.getString("mimeType")?.takeIf { it.isNotBlank() }
                ?: "application/octet-stream"
        )

        val result = JSObject()
        result.put("sessionId", id)
        call.resolve(result)
    }

    @PluginMethod
    fun appendChunk(call: PluginCall) {
        val session = getSession(call) ?: return
        val data = call.getString("data").orEmpty()
        if (data.isEmpty()) {
            call.resolve()
            return
        }

        try {
            val bytes = Base64.decode(data, Base64.DEFAULT)
            FileOutputStream(session.file, true).use { output ->
                output.write(bytes)
            }
            call.resolve()
        } catch (e: Exception) {
            call.reject("写入临时文件失败：${e.message}")
        }
    }

    @PluginMethod
    fun finishSave(call: PluginCall) {
        val session = getSession(call) ?: return

        /*
         * Android 10+ 使用 MediaStore 写入下载目录，不需要存储权限。
         * Android 9 及以下仍需 WRITE_EXTERNAL_STORAGE，按需申请。
         */
        if (
            Build.VERSION.SDK_INT <= Build.VERSION_CODES.P &&
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissionForAlias("storage", call, "finishSaveWithPermission")
            return
        }

        executor.execute { completeSave(call, session) }
    }

    @PermissionCallback
    fun finishSaveWithPermission(call: PluginCall) {
        if (
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            call.reject("存储权限被拒绝，请在系统设置中允许本应用写入存储后重试")
            return
        }

        val session = getSession(call) ?: return
        executor.execute { completeSave(call, session) }
    }

    private fun getSession(call: PluginCall): SaveSession? {
        val id = call.getString("sessionId").orEmpty()
        val session = sessions[id]
        if (session == null) {
            call.reject("保存会话不存在或已过期，请重新下载")
        }
        return session
    }

    private fun completeSave(call: PluginCall, session: SaveSession) {
        try {
            if (!session.file.exists() || session.file.length() == 0L) {
                throw IOException("文件内容为空")
            }

            val uri = writeToDownloads(session)
            sessions.values.remove(session)
            session.file.delete()

            val result = JSObject()
            result.put("success", true)
            result.put("uri", uri.toString())
            result.put("name", session.name)
            result.put("location", downloadLocationLabel)
            call.resolve(result)
        } catch (e: Exception) {
            call.reject("保存失败：${e.message}")
        }
    }

    private fun writeToDownloads(session: SaveSession): Uri {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val resolver = context.contentResolver
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, session.name)
                put(MediaStore.Downloads.MIME_TYPE, session.mimeType)
                put(MediaStore.Downloads.RELATIVE_PATH, downloadLocation)
                put(MediaStore.Downloads.IS_PENDING, 1)
            }

            val uri = resolver.insert(
                MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                values
            ) ?: throw IOException("系统无法创建下载文件")

            try {
                val output = resolver.openOutputStream(uri)
                    ?: throw IOException("系统无法写入下载目录")
                output.use { out ->
                    session.file.inputStream().use { input ->
                        input.copyTo(out, 64 * 1024)
                    }
                }

                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                uri
            } catch (e: Exception) {
                resolver.delete(uri, null, null)
                throw e
            }
        } else {
            val directory = File(
                Environment.getExternalStoragePublicDirectory(
                    Environment.DIRECTORY_DOWNLOADS
                ),
                "BingWallpaper"
            )
            if (!directory.exists() && !directory.mkdirs()) {
                throw IOException("无法创建下载目录")
            }

            val target = uniqueTargetFile(directory, session.name)
            FileOutputStream(target).use { output ->
                session.file.inputStream().use { input ->
                    input.copyTo(output, 64 * 1024)
                }
            }

            // 让文件尽快出现在系统的「下载」列表中
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, target.name)
                put(MediaStore.MediaColumns.MIME_TYPE, session.mimeType)
                put(MediaStore.MediaColumns.DATA, target.absolutePath)
            }
            context.contentResolver.insert(
                MediaStore.Files.getContentUri("external"),
                values
            )

            Uri.fromFile(target)
        }
    }

    private fun uniqueTargetFile(directory: File, name: String): File {
        var target = File(directory, name)
        var index = 1
        while (target.exists()) {
            val dot = name.lastIndexOf('.')
            val base = if (dot > 0) name.substring(0, dot) else name
            val extension = if (dot > 0) name.substring(dot) else ""
            target = File(directory, "$base ($index)$extension")
            index += 1
        }
        return target
    }

    @PluginMethod
    fun cancelSave(call: PluginCall) {
        val id = call.getString("sessionId").orEmpty()
        sessions.remove(id)?.file?.delete()
        call.resolve()
    }

    override fun handleOnDestroy() {
        sessions.values.forEach { it.file.delete() }
        sessions.clear()
        executor.shutdownNow()
        super.handleOnDestroy()
    }
}
