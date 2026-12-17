import {
    mkdir,
    readFile,
    readdir,
    rename,
    rm,
    writeFile
  } from 'node:fs/promises'
  import path from 'node:path'
  import { fileURLToPath } from 'node:url'
  
  const ROOT_DIR = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '..'
  )
  
  const PUBLIC_DIR = path.join(ROOT_DIR, 'public')
  const DOWNLOAD_DIR = path.join(PUBLIC_DIR, 'download')
  const METADATA_FILE = path.join(DOWNLOAD_DIR, 'helper-release.json')
  
  const REPOSITORY = 'chendada00/bing-wallpaper'
  const MIN_FILE_SIZE = 100 * 1024
  const MAX_RETRIES = 3
  
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  
  function validateMetadata(metadata) {
    if (!metadata || typeof metadata !== 'object') {
      throw new Error('发布信息格式不正确')
    }
  
    const { version, tag, publishedAt, downloads } = metadata
  
    if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
      throw new Error(`无效版本号：${version}`)
    }
  
    if (tag !== `v${version}`) {
      throw new Error(`版本号和 Tag 不一致：${version} / ${tag}`)
    }
  
    if (!publishedAt || Number.isNaN(new Date(publishedAt).getTime())) {
      throw new Error('发布时间无效')
    }
  
    const windowsFile =
      `BingWallpaperHelper-Setup-v${version}.exe`
  
    const macosFile =
      `BingWallpaperHelper-mac-v${version}.zip`
    const androidFile =
      `BingWallpaper-Android-v${version}.apk`



    /*
     * 所有安装包统一放在 public/download/（构建后即 /download/ 目录），
     * 与 helper-release.json 同级。App 检测更新时读
     * /download/helper-release.json，按这里的相对路径拼出站内 APK 地址，
     * 不再走 github.com 下载。
     */
    if (
      downloads.android &&
      downloads.android !== `/download/${androidFile}`
    ) {
      throw new Error('Android 下载地址与版本号不匹配')
    }


    const files = [
      {
        name: windowsFile,
        signature: 'MZ',
        dir: DOWNLOAD_DIR
      },
      {
        name: macosFile,
        signature: 'PK',
        dir: DOWNLOAD_DIR
      }
    ]

    if (downloads.android) {
      files.push({
        name: androidFile,
        signature: 'PK',
        dir: DOWNLOAD_DIR
      })
    }
  
    return {
      version,
      tag,
      files: files
    }
  }
  
  function getReleaseAssetUrl(tag, filename) {
    return (
      `https://github.com/${REPOSITORY}/releases/download/` +
      `${tag}/${encodeURIComponent(filename)}`
    )
  }
  
  async function downloadAsset(url, filename, signature) {
    let lastError
  
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        console.log(
          `下载 ${filename}（第 ${attempt}/${MAX_RETRIES} 次）`
        )
  
        const response = await fetch(url, {
          redirect: 'follow',
          cache: 'no-store',
          signal: AbortSignal.timeout(180000),
          headers: {
            'User-Agent': 'bing-wallpaper-build'
          }
        })
  
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }
  
        const buffer = Buffer.from(await response.arrayBuffer())
  
        if (buffer.length < MIN_FILE_SIZE) {
          throw new Error(`文件大小异常：${buffer.length} bytes`)
        }
  
        const fileSignature = buffer
          .subarray(0, 2)
          .toString('ascii')
  
        if (fileSignature !== signature) {
          throw new Error(
            `文件格式校验失败，预期 ${signature}，实际 ${fileSignature}`
          )
        }
  
        console.log(
          `下载完成：${filename}，${(buffer.length / 1024 / 1024).toFixed(2)} MB`
        )
  
        return buffer
      } catch (error) {
        lastError = error
  
        console.warn(
          `下载失败：${filename}，${error.message}`
        )
  
        if (attempt < MAX_RETRIES) {
          await delay(attempt * 2000)
        }
      }
    }
  
    throw new Error(
      `无法下载 ${filename}：${lastError?.message || '未知错误'}`
    )
  }
  
  async function main() {

    if (process.env.CAPACITOR_BUILD === '1') {
      console.log('Android App 构建：跳过桌面助手下载')
      process.exit(0)
    }

    console.log('========== 准备壁纸助手安装包 ==========')
  
    await mkdir(DOWNLOAD_DIR, { recursive: true })
    await mkdir(PUBLIC_DIR, { recursive: true })
  
    const metadata = JSON.parse(
      await readFile(METADATA_FILE, 'utf8')
    )
  
    const release = validateMetadata(metadata)
  
    console.log(`当前发布版本：${release.tag}`)
  
    // 先下载并校验两个文件，全部成功后再替换旧文件。
    const downloadedFiles = await Promise.all(
      release.files.map(async (file) => {
        const url = getReleaseAssetUrl(
          release.tag,
          file.name
        )
  
        const buffer = await downloadAsset(
          url,
          file.name,
          file.signature
        )
  
        return {
          ...file,
          buffer
        }
      })
    )
  
    const tempFiles = []
  
    try {
      // 先写临时文件，避免下载过程中留下不完整的正式文件。
      for (const file of downloadedFiles) {
        const tempPath = path.join(
          file.dir,
          `.${file.name}.tmp`
        )
  
        await writeFile(tempPath, file.buffer)
  
        tempFiles.push({
          tempPath,
          filename: file.name,
          dir: file.dir
        })
      }
  
      /*
       * 清理旧版本和此前使用的无版本号文件名。
       * 现在统一放 public/download/；public/ 根目录也扫一遍，
       * 用来清掉早前误放在站点根目录的历史 APK。
       */
      const stalePatterns = [
        {
          dir: PUBLIC_DIR,
          pattern: /^BingWallpaper-Android(?:-v\d+\.\d+\.\d+)?\.apk$/i
        },
        {
          dir: DOWNLOAD_DIR,
          pattern:
            /^(?:BingWallpaperHelper-(?:Setup|mac)|BingWallpaper-Android)(?:-v\d+\.\d+\.\d+)?\.(?:exe|zip|apk)$/i
        }
      ]

      for (const { dir, pattern } of stalePatterns) {
        const existingFiles = await readdir(dir)

        for (const filename of existingFiles) {
          if (pattern.test(filename)) {
            await rm(
              path.join(dir, filename),
              { force: true }
            )
          }
        }
      }
  
      // 将新版本文件移动到正式位置。
      for (const file of tempFiles) {
        await rename(
          file.tempPath,
          path.join(file.dir, file.filename)
        )
      }
    } catch (error) {
      for (const file of tempFiles) {
        await rm(file.tempPath, { force: true }).catch(() => {})
      }
  
      throw error
    }
  
    console.log('========== 安装包准备完成 ==========')
    console.log(`版本：${release.tag}`)
    console.log('Windows / macOS / Android 安装包已放入 public/download（构建后位于 /download/）')
  }
  
  main().catch((error) => {
    console.error('准备安装包失败：', error)
    process.exitCode = 1
  })