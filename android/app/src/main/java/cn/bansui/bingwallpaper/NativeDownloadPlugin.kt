package cn.bansui.bingwallpaper

import android.Manifest
import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.util.Log
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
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
import java.util.Collections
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
    private val downloadSources = ConcurrentHashMap<Long, File>()
    private val downloadUris = ConcurrentHashMap<Long, Uri>()
    private val downloadNames = ConcurrentHashMap<Long, String>()
    private val pendingDownloadNames = Collections.synchronizedSet(mutableSetOf<String>())
    private val executor = Executors.newSingleThreadExecutor()
    private var downloadReceiver: BroadcastReceiver? = null

    private val completionReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val id = intent?.getLongExtra(
                DownloadManager.EXTRA_DOWNLOAD_ID,
                -1L
            ) ?: return
            downloadNames.remove(id)?.let(pendingDownloadNames::remove)
            val source = downloadSources.remove(id)
            val sourceUri = downloadUris.remove(id)
            if (source == null && sourceUri == null) return

            // 无论成功或失败，DownloadManager 都已结束读取，可以清理临时文件。
            source?.delete()
            sourceUri?.let {
                context?.revokeUriPermission(
                    it,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            }
        }
    }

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

            // 与浏览器下载一致：同名文件自动追加 (1)、(2)，不覆盖旧文件。
            val uniqueName = reserveDownloadName(name)
            val request = buildDownloadRequest(
                uri,
                uniqueName,
                mimeType,
                title,
                description
            )

            val downloadId = try {
                manager.enqueue(request)
            } catch (e: Exception) {
                pendingDownloadNames.remove(uniqueName)
                throw e
            }
            registerCompletionReceiver()
            downloadNames[downloadId] = uniqueName

            val result = JSObject()
            result.put("success", true)
            result.put("downloadId", downloadId)
            result.put("name", uniqueName)
            result.put("location", downloadLocationLabel)
            result.put("viaSystemDownload", true)
            call.resolve(result)
        } catch (e: Exception) {
            call.reject("无法创建系统下载任务：${e.message}")
        }
    }

    private fun buildDownloadRequest(
        uri: Uri,
        name: String,
        mimeType: String,
        title: String,
        description: String
    ): DownloadManager.Request {
        return DownloadManager.Request(uri).apply {
            // 部分 CDN（如原图使用的 Cloudflare 节点）会拦截或拖延
            // DownloadManager 默认的 AndroidDownloadManager 标识，导致浏览器
            // 能打开、系统下载却一直等待或超时。与 WebView 使用一致的浏览器
            // 请求标识，不改变下载地址、文件内容或 HTTPS 校验。
            addRequestHeader(
                "User-Agent",
                "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A.240205.004; wv) " +
                    "AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 " +
                    "Chrome/120.0.6099.230 Mobile Safari/537.36"
            )
            setTitle(title)
            setDescription(description)
            setMimeType(mimeType)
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
    }

    /** 与浏览器下载行为一致，保留完整扩展名并追加 (1)、(2)… */
    private fun reserveDownloadName(requestedName: String): String {
        return synchronized(pendingDownloadNames) {
            val name = uniqueDownloadName(requestedName)
            pendingDownloadNames.add(name)
            name
        }
    }

    private fun uniqueDownloadName(requestedName: String): String {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val projection = arrayOf(MediaStore.Downloads.DISPLAY_NAME)
            val selection =
                "${MediaStore.Downloads.RELATIVE_PATH} = ?"
            val args = arrayOf("$downloadLocation/")

            context.contentResolver.query(
                MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                projection,
                selection,
                args,
                null
            )?.use { cursor ->
                val names = mutableSetOf<String>()
                val column = cursor.getColumnIndexOrThrow(
                    MediaStore.Downloads.DISPLAY_NAME
                )
                while (cursor.moveToNext()) {
                    names.add(cursor.getString(column))
                }
                return numberedName(requestedName) {
                    it in names || it in pendingDownloadNames
                }
            }
        } else {
            val directory = File(
                Environment.getExternalStoragePublicDirectory(
                    Environment.DIRECTORY_DOWNLOADS
                ),
                "BingWallpaper"
            )
            return numberedName(requestedName) {
                File(directory, it).exists() || it in pendingDownloadNames
            }
        }

        return requestedName
    }

    private fun numberedName(
        requestedName: String,
        exists: (String) -> Boolean
    ): String {
        if (!exists(requestedName)) return requestedName
        val dot = requestedName.lastIndexOf('.')
        val base = if (dot > 0) requestedName.substring(0, dot) else requestedName
        val extension = if (dot > 0) requestedName.substring(dot) else ""
        var index = 1
        while (true) {
            val candidate = "$base ($index)$extension"
            if (!exists(candidate)) return candidate
            index += 1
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

            // 本地生成的图片/ZIP 也交给系统下载管理器，拥有通知栏进度和下载记录。
            // 只有系统下载不可用时才回退 MediaStore 直接写入。
            val systemResult = try {
                enqueueLocalFile(session)
            } catch (e: Exception) {
                Log.w("NativeDownload", "系统下载不可用，回退应用内保存", e)
                null
            }

            sessions.values.remove(session)

            val result = JSObject()
            if (systemResult != null) {
                result.put("success", true)
                result.put("downloadId", systemResult.first)
                result.put("name", systemResult.second)
                result.put("viaSystemDownload", true)
            } else {
                val uri = writeToDownloads(session)
                session.file.delete()
                result.put("success", true)
                result.put("uri", uri.toString())
                result.put("name", session.name)
            }
            result.put("location", downloadLocationLabel)
            val message = if (systemResult != null) {
                "已加入系统下载：${result.optString("name")}"
            } else {
                "系统下载不可用，已保存到 $downloadLocationLabel"
            }
            activity.runOnUiThread {
                Toast.makeText(context, message, Toast.LENGTH_LONG).show()
            }
            call.resolve(result)
        } catch (e: Exception) {
            call.reject("保存失败：${e.message}")
        }
    }

    private fun enqueueLocalFile(session: SaveSession): Pair<Long, String> {
        val manager = context.getSystemService(
            Context.DOWNLOAD_SERVICE
        ) as DownloadManager
        val name = reserveDownloadName(session.name)
        val sourceUri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            session.file
        )

        // 系统下载进程需要读取应用 Cache 中的临时文件。
        context.grantUriPermission(
            "com.android.providers.downloads",
            sourceUri,
            Intent.FLAG_GRANT_READ_URI_PERMISSION
        )
        return try {
            registerCompletionReceiver()
            val request = buildDownloadRequest(
                sourceUri,
                name,
                session.mimeType,
                name,
                "保存到 $downloadLocationLabel"
            )
            val id = manager.enqueue(request)
            downloadSources[id] = session.file
            downloadUris[id] = sourceUri
            downloadNames[id] = name
            id to name
        } catch (e: Exception) {
            pendingDownloadNames.remove(name)
            context.revokeUriPermission(
                sourceUri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION
            )
            throw e
        }
    }

    private fun registerCompletionReceiver() {
        if (downloadReceiver != null) return
        val receiver = completionReceiver
        ContextCompat.registerReceiver(
            context,
            receiver,
            IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
        downloadReceiver = receiver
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
        // 只有 Activity 真正销毁时才删除临时源；正在进行的系统下载会失败而不是留下半成品。
        downloadSources.values.forEach { it.delete() }
        downloadSources.clear()
        downloadUris.values.forEach {
            context.revokeUriPermission(it, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        downloadUris.clear()
        downloadNames.clear()
        pendingDownloadNames.clear()
        downloadReceiver?.let {
            context.unregisterReceiver(it)
            downloadReceiver = null
        }
        executor.shutdownNow()
        super.handleOnDestroy()
    }
}
