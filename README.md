
<div align="center">

# 🖼️ Bing Wallpaper
      
### 🌅 收藏每一天的风景，让壁纸不止于壁纸

**Bing 每日壁纸收藏 · 浏览 · 搜索 · 色彩探索 · AI 故事 · 多端一键设壁纸（支持多显示器按屏设置）**

[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Capacitor](https://img.shields.io/badge/Capacitor-Android-3dc4e4)](https://capacitorjs.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

🌐 **在线体验：** [bing.伴随.cn](https://bing.xn--xpqp35o.cn/)  
🗂️ **壁纸数据：** [bing-data.伴随.cn](https://bing-data.伴随.cn)  
🖥️ **UHD 高清图片：** [bing-uhd.伴随.cn](https://bing-uhd.伴随.cn)

<img src="https://random.xn--xpqp35o.cn/random?dir=bing" width="80%" style="border-radius: 10px"/>

</div>

---

## ✨ 项目简介

`bing-wallpaper` 是一个 Bing 每日壁纸收藏与浏览项目。

项目基于 **Vue 3 + Vite** 构建，采用静态部署架构，同时通过 Capacitor 打包 Android App，并提供 Windows / macOS 桌面壁纸助手。

这里不只是每天看看 Bing 换了什么图片，还希望把每一张壁纸长期保存下来，让它们能够被搜索、被发现、被分析，也能方便地设置为设备壁纸。

### 🌟 核心体验

- 🗓️ **每日收藏**：持续收录 Bing 每日壁纸，按日期和月份浏览历史图片。
- 🔎 **全历史搜索**：支持关键词、日期和历史数据搜索。
- 🎨 **颜色探索**：通过主色调和 HSV 颜色分布认识每张图片。
- ✨ **AI 视界**：为壁纸提供故事化解读，探索图片背后的意境。
- 🖼️ **高清原图**：支持 UHD 原图查看与下载。
- 📦 **批量下载**：按日期区间批量下载壁纸，并打包为 ZIP。
- 📱 **多端体验**：支持 Web、Android、Windows 和 macOS。
- 🚀 **一键设壁纸**：从网页或 App 将喜欢的图片设置为设备壁纸，桌面端支持检测多显示器并按屏设置。

## 🧭 项目架构

整个系统由三个仓库和一个桌面助手组成：

| 组成 | 职责 |
|---|---|
| 🌐 `bing-wallpaper` | 前端页面、搜索、详情页、SEO、Android App、桌面壁纸助手 |
| 🗂️ `bing-data` | 月度 JSON、历史索引、预览图、Base64、颜色分析与 AI 故事数据 |
| 🖥️ `bing-uhd` | UHD 高清图片镜像 |
| ⚙️ `wallpaper-helper` | Windows / macOS 本机壁纸设置助手 |

```text
                 🌅 Bing 每日壁纸
                        │
                        ▼
              ┌──────────────────┐
              │    bing-data     │
              │                  │
              │ 月度 JSON / 索引  │
              │ Preview / Base64 │
              │ HSV / AI 故事     │
              └────────┬─────────┘
                       │
                       ▼
              ┌──────────────────┐
              │  bing-wallpaper  │──────┐
              │                  │      │
              │ Vue 网站 / SEO   │      ▼
              │ Android App      │  ┌──────────────┐
              │ 搜索 / 下载      │  │   bing-uhd   │
              └────────┬─────────┘  │ UHD 图片镜像 │
                       │            └──────────────┘
                       │ bingwp://
                       ▼
              ┌──────────────────┐
              │ wallpaper-helper │
              │ Windows / macOS  │
              └──────────────────┘
```

## 🚀 功能介绍

### 🗓️ 01 · 每日壁纸浏览

- 按日期浏览 Bing 每日壁纸。
- 支持按月份逐步加载历史内容。
- 每张壁纸拥有独立详情页，例如 `/wallpaper/2026-09-23`。
- 支持高清原图查看，官方 UHD 地址不可用时自动回退到自建镜像。
- 高清查看器中点击显示器左右两侧空白可直接返回首页，点击图片与下方信息不会误关。
- 支持沉浸式浏览，隐藏多余界面元素，专注欣赏图片。
- 支持主页面顶部与底部导航的隐藏和恢复。

### 🔎 02 · 搜索与发现

- 🔍 关键词搜索：根据壁纸标题、描述等内容查找图片。
- 📅 日期搜索：快速定位指定日期的壁纸。
- 🗂️ 全历史搜索：基于轻量索引查找历史数据，再按需加载相关月份。
- 🌈 颜色筛选：按照图片的主色调探索壁纸。
- ⚡ 按需加载：避免一次性加载所有历史数据。

### 🎨 03 · 色彩分析

每张壁纸都可以通过颜色数据了解整体色彩构成。

- 🎨 主色调提取：展示图片的代表性颜色。
- 🌈 首页色彩指纹：快速了解图片整体色彩组成。
- 📊 详情页 HSV 颜色分布：展示完整的 108 个颜色区域。

HSV 颜色分布由以下维度组成：

```text
Hue（色相）             12 桶
Saturation（饱和度）     3 桶
Value（明度）            3 桶

12 × 3 × 3 = 108 个颜色区域
```

**需要注意：** 颜色直方图统计的是整张图片中不同颜色区间的像素数量，并不代表图片的空间位置。因此，直方图左上角的格子并不对应原图左上角。

### ✨ 04 · AI 视界

让每张壁纸拥有自己的故事。

- 📝 为壁纸提供故事化解读。
- 🌙 从自然、风景、建筑和人文等角度理解图片。
- 🗂️ 支持按关键词和月份探索 AI 故事。
- 🖼️ 支持将故事内容导出为图片。
- 📦 支持批量导出 AI 故事图片。

AI 故事数据由数据仓库中的任务逐步补充，尚未生成的壁纸会显示相应占位状态。

### 📦 05 · 高清下载与批量下载

- 🖼️ 下载单张壁纸。
- 🔍 查看 UHD 高清原图。
- 📅 选择日期区间进行批量下载。
- 📁 支持预览图或 UHD 原图。
- 🗜️ 自动打包为 ZIP 文件。
- ⏸️ 支持暂停、继续和取消。
- ⚠️ 展示下载失败的项目。
- ⚡ 复用缓存，减少重复下载。

### 📱 06 · Android App

基于 Capacitor 9 构建，并通过 Kotlin 原生插件实现壁纸设置和下载能力。

- 🏠 设置桌面壁纸。
- 🔒 设置锁屏壁纸。
- 🏠🔒 同时设置桌面与锁屏。
- 📥 原生下载能力。
- 🔄 检查 GitHub Releases 版本更新。
- 📲 针对 App 与手机浏览器提供不同的交互体验。

### 🖥️ 07 · Windows / macOS 桌面助手

通过自定义协议 `bingwp://`，让网页能够调用本机助手设置系统壁纸。

| 平台 | 桌面 | 锁屏 | 同时设置 | 多显示器按屏设置 |
|---|---|---|---|---|
| 🪟 Windows | ✅ | ✅ | ✅ | ✅ |
| 🍎 macOS | ✅ | 系统接口不支持单独设置 | 按桌面设置处理 | ✅（仅桌面） |
| 🤖 Android App | ✅ | ✅ | ✅ | — |

桌面助手使用 Go 编写，安装后注册 `bingwp://` 协议。

浏览器点击设壁纸后，将图片地址交给本机助手，由助手完成下载和系统设置。

#### 🖥️ 多显示器检测与按屏设置

浏览器没有枚举物理显示器的 API，因此检测沿用 `bingwp://` 协议，由本机助手完成：

```text
网页生成随机端口 + 一次性 token
        │
        ▼
bingwp://detect?port=<端口>&token=<令牌>
        │
        ▼
助手枚举显示器，在 127.0.0.1:<端口>/monitors?token=<令牌>
临时开启一次性 HTTP 服务，返回 JSON
（序号 / 名称 / 分辨率 / 主屏标记 / 助手版本）
        │
        ▼
浏览器取走结果，服务随即关闭、助手进程退出（不常驻后台）
```

- 📋 检测结果（含显示器列表与助手版本号）缓存在 `localStorage`，打开「设置壁纸」弹窗优先读缓存、不调起助手；点击「检测显示器 / 重新检测」才强制刷新。
- 🎯 桌面端弹窗可选择「所有显示器」或指定某一台显示器（显示名称、分辨率与主屏标记）。选择后通过 `bingwp://set?...&monitor=<序号>` 传给助手，序号从 0 开始，省略则应用到全部屏幕。显示器序号只作用于桌面壁纸：Windows 锁屏壁纸为系统统一设置、仅在主显示器显示，无法单独指定副屏；选择「桌面和锁屏」时桌面按所选显示器应用，锁屏仍为系统统一设置。
- 🪟 Windows 基于 `IDesktopWallpaper` 枚举与按屏设置；🍎 macOS 基于 `system_profiler` / AppleScript 枚举与按屏设置。
- 🔒 临时本地服务只响应携带正确 token 的请求，并带超时兜底，不会常驻监听。

#### 🔄 助手版本更新检测

Windows 桌面端支持检测助手更新：下载页与未安装引导弹窗读取站内 `helper-release.json`，并与检测显示器时缓存的本机助手版本比对；已是最新版时不再重复展示下载按钮，可手动点击「检测更新」重新核对。macOS 暂不提供该项检测。

### 🔔 08 · 网站通知

支持远程通知数据：

- 📢 自定义通知标题和内容。
- 🔗 设置跳转链接。
- ⏰ 设置自动关闭时间。
- 🙈 用户可以手动关闭。
- 💾 记录已关闭通知，避免重复打扰。

## 🖼️ 图片加载策略

不同场景使用不同尺寸的图片资源，避免首页一次性加载大量 UHD 原图。

| 字段 | 用途 |
|---|---|
| `preview` | 首页卡片与普通浏览使用的预览图 |
| `base64` | 小尺寸 JPEG Base64，用于模糊占位和首页背景等视觉效果 |
| `sourceImage` | Bing 官方 UHD 原图地址 |
| `image` | 项目维护的 UHD 高清镜像地址 |

典型加载流程：

```text
🏠 首页
   └── preview / base64 占位

🖼️ 详情页 / 高清查看
   ├── 优先尝试 Bing 官方 UHD 原图
   └── 官方资源不可用时回退到项目 UHD 镜像
```

`base64` 是小尺寸占位资源，不是 UHD 原图，也不应该作为高清下载地址。

## 🔤 字体加载策略

界面使用钉钉进步体，按 `unicode-range` 切成 40 个 woff2 分片，连同 `@font-face` 清单一起打包进项目（`src/assets/fonts/`），由浏览器按页面实际用到的字符按需加载：

- 同源加载，避免第三方 CDN 的跨境延迟与额外 DNS/TLS 握手。
- 所有 `@font-face` 均设置 `font-display: swap`，字体未就绪时先用系统字体立即显示正文，避免弱网下打开 AI 视界等大段文字时空白等待。
- 构建产物带内容 hash，命中 `vercel.json` 中 `/assets/(.*)` 的 1 年 immutable 缓存。

## 🗂️ 数据加载与历史搜索

默认数据源为 `https://bing-data.伴随.cn`。

项目通过根目录 `data-source.json` 固定数据仓库的 commit SHA，保证构建使用确定版本的数据。

### 📂 数据组织方式

```text
data/
├── index.json
├── 2026/
│   ├── 01.json
│   ├── 02.json
│   └── ...
└── 2025/
    └── ...
```

以上为数据仓库中的数据组织示意，数据文件实际由独立的 `bing-data` 仓库维护。

### 🔍 全历史搜索流程

```text
用户输入搜索条件
       │
       ▼
读取轻量历史索引 index.json
       │
       ▼
查找匹配日期
       │
       ▼
按日期分组对应月份
       │
       ▼
加载相关月度 JSON
       │
       ▼
最终匹配并展示
```

这种方式可以减少全历史搜索时的网络请求和内存占用。

## 🧭 详情页与 SEO

构建阶段会根据壁纸数据生成独立静态页面及 SEO 相关文件。

- 🗺️ 自动生成 `sitemap.xml`。
- 🤖 自动生成 `robots.txt`。
- 🖼️ 为单张壁纸生成独立静态页面。
- 🔗 生成页面标题、描述及规范 URL。
- 📱 支持 Open Graph 和 Twitter 元信息。
- 🧩 生成 ImageObject JSON-LD 结构化数据。
- ⏮️⏭️ 支持详情页前后壁纸导航。

## 🛠️ 技术栈

| 技术 | 使用场景 |
|---|---|
| 🟢 Vue 3 | 前端框架 |
| ⚡ Vite 7 | 开发与构建 |
| 📱 Capacitor 9 | Android App |
| ☕ Kotlin | Android 原生插件 |
| 🐹 Go | Windows / macOS 桌面助手 |
| 📦 zip.js | 批量下载 ZIP 打包 |
| 🖼️ html-to-image | AI 故事图片导出 |
| 🟨 JavaScript / CSS | 页面交互与样式 |
| 🟩 Node.js | 构建脚本、Sitemap 与静态页面生成 |

## 💻 本地开发

### 📋 环境要求

- Node.js：建议使用当前受支持的 LTS 版本。
- npm：随 Node.js 安装。
- Android 开发：需要 Android Studio 和对应 SDK。
- 桌面助手开发：需要 Go 环境。

### 🚀 启动项目

```bash
# 1. 克隆仓库
git clone https://github.com/chendada00/bing-wallpaper.git

# 2. 进入项目
cd bing-wallpaper

# 3. 安装依赖
npm install

# 4. 启动开发服务器
npm run dev

# 5. 生产构建
npm run build

# 6. 本地预览
npm run preview
```

### 🏗️ 构建流程

```text
npm run build
  ├── prebuild
  │   ├── generate-sitemap.mjs
  │   ├── generate-wallpaper-pages.mjs
  │   └── prepare-helper-downloads.mjs
  │
  └── vite build
```

生产构建前会准备 Sitemap、壁纸详情静态页面和桌面助手安装包。

### 🤖 Android App 构建

```bash
npm run build:android
npx cap sync android
```

App 的打包与签名配置位于 `android/` 目录。

### 🖥️ 桌面助手构建

```bash
cd wallpaper-helper

./build.sh win     # Windows 主程序 + NSIS 安装包
./build.sh mac     # macOS 通用 App + ZIP
./build.sh all     # 同时构建
```

详细说明见 [`wallpaper-helper/README.md`](wallpaper-helper/README.md)。

## ⚙️ 环境变量

在项目根目录创建 `.env.local`，根据部署需求配置：

```dotenv
# 壁纸数据源
VITE_DATA_BASE_URL=https://bing-data.伴随.cn

# 正式网站地址
VITE_SITE_URL=https://bing.伴随.cn

# UHD 高清镜像
VITE_UHD_BASE_URL=https://bing-uhd.伴随.cn

# 批量下载最大月份数
VITE_BULK_DOWNLOAD_MAX_MONTHS=3

# JSONBin 通知数据
VITE_JSONBIN_URL=https://api.jsonbin.io/v3/b/YOUR_BIN_ID
VITE_JSONBIN_ACCESS_KEY=YOUR_READ_ONLY_ACCESS_KEY
```

| 变量 | 用途 |
|---|---|
| `VITE_DATA_BASE_URL` | 壁纸数据仓库根地址 |
| `VITE_SITE_URL` | 正式网站地址，用于生成 SEO 页面 |
| `VITE_UHD_BASE_URL` | UHD 高清图片镜像地址 |
| `VITE_BULK_DOWNLOAD_MAX_MONTHS` | 批量下载允许选择的最大月份数 |
| `VITE_JSONBIN_URL` | JSONBin 通知数据 API 地址 |
| `VITE_JSONBIN_ACCESS_KEY` | JSONBin 只读 Access Key |
| `CAPACITOR_BUILD` | App 构建时设为 `1`，跳过桌面助手安装包下载 |

### 🔐 安全提醒

1. 所有 `VITE_` 变量都会在前端构建时暴露给浏览器，不要放入服务端秘密。
2. JSONBin 应使用权限尽可能小的只读 Access Key。
3. `.env.local` 和 `.env` 不应提交到 Git 仓库。
4. 如果密钥曾经公开，应及时撤销并重新生成。
5. 修改部署平台环境变量后，需要重新构建和部署。

## 🌐 部署说明

本项目是静态前端，可以部署到支持 Vite 静态构建的平台，例如：

- ☁️ Cloudflare Pages
- 🌐 EdgeOne Pages
- ▲ Vercel
- 📦 Netlify
- 🐙 GitHub Pages

### ✅ 部署检查清单

- [ ] `VITE_DATA_BASE_URL` 指向可访问的数据源。
- [ ] `VITE_SITE_URL` 使用正式 HTTPS 域名。
- [ ] `VITE_UHD_BASE_URL` 指向可访问的 UHD 镜像。
- [ ] `VITE_BULK_DOWNLOAD_MAX_MONTHS` 符合预期。
- [ ] JSONBin URL 和只读 Access Key 配置正确。
- [ ] GitHub Secrets 已配置。
- [ ] Sitemap、robots 和壁纸详情页成功生成。
- [ ] 月度 JSON、预览图和详情图片请求正常。
- [ ] 同源字体分片（`/assets/*.woff2`）可正常加载。
- [ ] 如需桌面设壁纸，确认助手安装包可以正常下载。

如果使用独立的数据域名，还需要确保数据服务正确提供跨域访问响应头。

## 🔗 相关链接

- 🌐 [在线网站](https://bing.xn--xpqp35o.cn/)
- 🐙 [bing-wallpaper 前端仓库](https://github.com/chendada00/bing-wallpaper)
- 🗂️ [bing-data 数据仓库](https://github.com/chendada00/bing-data)
- 🖥️ [bing-uhd 高清图片仓库](https://github.com/chendada00/bing-uhd)

## 📄 License

本项目代码使用 MIT License，详见仓库中的 `LICENSE` 文件。

⚠️ 壁纸图片版权及使用条款仍以图片原始权利方的规定为准，MIT License 不代表图片内容也采用 MIT 授权。
