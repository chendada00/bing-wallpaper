# 🖼️ Bing Wallpaper

<div align="center">

**Bing 每日壁纸收藏、浏览、搜索、色彩探索与一键设壁纸**

[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Capacitor](https://img.shields.io/badge/Capacitor-Android-3dc4e4)](https://capacitorjs.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

🌐 **在线网站：** [bing.伴随.cn](https://bing.xn--xpqp35o.cn/)  
🗂️ **壁纸数据：** [bing-data.伴随.cn](https://bing-data.伴随.cn)  
🖥️ **UHD 高清图片：** [bing-uhd.伴随.cn](https://bing-uhd.伴随.cn)

<img src="https://random.xn--xpqp35o.cn/random?dir=bing" width="80%" style="border-radius: 10px"/>

</div>

---

## ✨ 项目简介

`bing-wallpaper` 是一个 Bing 每日壁纸收藏与浏览项目，基于 Vue 3 + Vite 构建，采用静态部署架构，同时通过 Capacitor 打包了 Android App，并配有一个本机壁纸助手程序。

网站持续收录 Bing 每日壁纸，提供按月份浏览、关键词/日期/全历史搜索、颜色筛选、高清查看与下载、HSV 颜色分析、AI 壁纸故事、一键设为壁纸等功能。

整个系统由三个仓库组成：

| 仓库 | 职责 |
|---|---|
| [`bing-wallpaper`](https://github.com/chendada00/bing-wallpaper) | 前端页面、搜索、详情页、SEO、Android App、桌面壁纸助手 |
| [`bing-data`](https://github.com/chendada00/bing-data) | 月度 JSON、历史索引、预览图、Base64、颜色分析与 AI 故事数据 |
| [`bing-uhd`](https://github.com/chendada00/bing-uhd) | UHD 高清图片镜像 |

## 🚀 功能一览

### 浏览与搜索

- 🗓️ 按日期浏览 Bing 每日壁纸，支持按月份逐步加载历史内容
- 🔎 关键词搜索、日期搜索与全历史搜索（基于轻量索引，按需加载月度数据）
- 🌈 按主色调筛选壁纸
- 🖼️ 每张壁纸拥有独立详情页，访问地址形如 `/wallpaper/2026-09-23`
- 🔍 高清原图查看，官方 UHD 链接失败时自动回退到自建镜像
- ⬇️ 高清原图下载
- 📦 按日期区间批量下载（预览图 / UHD 原图，打包为 ZIP）
- ⚡ 预览图 + Base64 模糊占位，减少加载空白感
- 🔄 沉浸式壁纸浏览：详情页隐藏界面元素，专注看图
- 👁️ 主页面悬浮按钮：一键隐藏/恢复顶部与底部导航，隐藏时主图贴近顶部并保留呼吸间距，所有客户端生效
- 📱 桌面端与移动端响应式适配，窄屏下按钮自动居中、筛选框在最大宽度内自适应

### 色彩分析

- 🎨 图片主色调提取与展示
- 🧬 首页色彩指纹，快速了解图片整体色彩组成
- 📊 详情页展示 108 个 HSV 颜色区域（12 色相 × 3 饱和度 × 3 明度）的分布

### AI 与通知

- ✨ **AI 视界**：逐张壁纸的故事解读，由定时任务逐步补充，支持导出为图片
- 🔔 远程通知：公告、站点说明、链接与自动关闭，支持手动关闭且不会反复打扰

### 设为壁纸

- 🖥️ **Windows**：可分别设置桌面壁纸、锁屏壁纸，或两者同时设置
- 🍎 **macOS**：设置桌面壁纸（系统未开放第三方单独修改锁屏壁纸的接口，锁屏跟随桌面壁纸）
- 🤖 **Android App**：原生设置桌面 / 锁屏 / 两者，无需系统 picker
- 📲 手机浏览器：引导下载 Android App
- 🔄 App 每次打开自动检测新版本，有更新时提示；插件下载弹窗区分手机浏览器与 App 两种场景
- ⬆️ App 与桌面助手均通过 GitHub Releases 校验更新

### 工程能力

- 🧭 自动生成 `sitemap.xml` 与 `robots.txt`，并为单张壁纸生成独立静态页面
- 📌 数据源按 commit SHA 固定，避免上游更新导致构建结果漂移
- 🔁 数据源更新后自动触发重新部署
- 📢 PushPlus 每日壁纸推送
- 🧱 桌面壁纸助手有独立的构建与发布工作流

## 🧩 四个组成部分如何协作

```text
Bing 每日壁纸
      │
      ▼
┌─────────────────────┐
│      bing-data      │
│ 月度 JSON / 索引     │
│ preview / Base64    │
│ 主色调 / HSV / AI 故事│
└──────────┬──────────┘
           │ 提供数据与预览资源
           ▼
┌─────────────────────┐       ┌─────────────────────┐
│   bing-wallpaper    │──────▶│       bing-uhd      │
│  Vue 网站 / Android │ 高清图 │     UHD 图片镜像     │
└──────────┬──────────┘       └─────────────────────┘
           │ bingwp:// 协议
           ▼
┌─────────────────────┐
│  wallpaper-helper   │
│ Windows / macOS 助手 │
└─────────────────────┘
```

- **前端：** `https://bing.伴随.cn`
- **数据：** `https://bing-data.伴随.cn`
- **UHD：** `https://bing-uhd.伴随.cn`

前端负责页面展示、搜索、图片交互与壁纸详情页面生成；数据仓库负责历史数据、颜色分析及 AI 故事；UHD 仓库负责高清图片资源；壁纸助手负责接收网页的协议调用并真正修改系统壁纸。

## 🖼️ 图片加载策略

不同页面场景使用不同尺寸的资源，避免首页一次性加载大量 UHD 原图。

| 字段 | 用途 |
|---|---|
| `preview` | 首页卡片和普通浏览使用的预览图 |
| `base64` | 小尺寸 JPEG 的 Base64 数据，用于模糊占位及首页背景等视觉效果 |
| `sourceImage` | Bing 官方 UHD 原图地址 |
| `image` | 项目维护的 UHD 高清镜像地址 |

典型加载逻辑：

```text
首页卡片
  └─ preview / base64 占位

详情页或高清查看
  ├─ 优先尝试 sourceImage（官方 UHD）
  └─ 官方资源不可用时回退到 image（项目 UHD 镜像）
```

`base64` 是小尺寸占位资源，不是 UHD 原图，也不应作为高清下载地址。

## 🗂️ 数据加载与历史搜索

默认数据源为 `https://bing-data.伴随.cn`。版本通过根目录 `data-source.json` 固定到具体 commit SHA：

```json
{
  "repository": "chendada00/bing-data",
  "ref": "e6d03290b1f6e7baf4771d845b9ff9b0586eb3cf"
}
```

数据按年份和月份拆分：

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

### 普通浏览

按月份逐步加载数据，用户可以持续浏览历史壁纸，而不需要一次性下载全部历史数据。

### 全历史搜索

```text
用户输入搜索条件
       │
       ▼
读取 data/index.json（轻量索引）
       │
       ▼
查找匹配日期 → 按日期分组对应月份
       │
       ▼
加载相关月度 JSON → 最终匹配并展示
```

全历史索引主要包含日期、标题和描述等轻量信息。找到匹配日期后，前端再加载相关月份的数据，避免一次性下载所有月度 JSON。

## 🎨 色彩指纹与 HSV 颜色分布

每张壁纸保存主色调数据以及 HSV 颜色直方图，用于颜色展示、颜色搜索与图片色彩分析。

```text
Hue（色相）            12 桶
Saturation（饱和度）    3 桶
Value（明度）           3 桶

12 × 3 × 3 = 108 个颜色区域
```

- **首页色彩指纹**：简化展示图片整体色彩组成
- **详情页颜色分布**：展示完整的 108 个 HSV 区域

颜色分布统计的是整张图片中不同 HSV 色彩区域的像素数量，**并不代表原图的空间位置**。图中左上角格子不等于原始图片的左上角，每个格子代表一个颜色分类区间。

## ✨ AI 视界

「AI 视界」为每张壁纸提供一段故事化解读，数据由数据仓库中的定时任务逐步补充，未生成的壁纸会显示占位状态。面板内支持将解读内容导出为图片。

## 🖼️ 壁纸详情与沉浸式浏览

每张壁纸拥有独立详情页面，包含原图与高清查看、日期标题描述、主色调、颜色分布、下载与设为壁纸。

详情页支持沉浸式浏览模式：隐藏界面元素，只保留必要的操作入口，专注查看壁纸。构建脚本会额外生成沉浸式壁纸页面，**移动端不会生成**（避免小屏体验问题）。

主页面另有悬浮按钮，点击后顶部导航向上隐藏、底部导航向下隐藏，再次点击恢复。隐藏时导航占位一并收回，并在顶部保留少量间距，主图不会被完全切断。

## 🖥️ 一键设为壁纸

浏览器出于安全限制无法直接修改系统壁纸，因此不同平台采用不同方式：

| 平台 | 实现方式 | 可选位置 |
|---|---|---|
| Android App | Capacitor 原生插件调用 `WallpaperManager` | 桌面 / 锁屏 / 两者 |
| Android 浏览器 | 引导下载 App | — |
| Windows | `bingwp://` 协议调用本机助手 | 桌面 / 锁屏 / 两者 |
| macOS | `bingwp://` 协议调用本机助手 | 桌面 |

### Android App

- 基于 Capacitor 9 打包，`appId` 为 `cn.bansui.bingwallpaper`
- 原生插件 `NativeWallpaper` 下载 HTTPS 图片后调用 `WallpaperManager.setStream()`，通过 `FLAG_SYSTEM` / `FLAG_LOCK` 控制设置目标
- 每次打开及从后台回到前台都会检查 GitHub Releases 上的新版本，有更新才提示
- 沉浸式浏览入口在 App 内隐藏（通过 Capacitor 运行时判断，不依赖屏幕宽度）

### 桌面壁纸助手

助手是 Go 编写的命令行程序，安装后注册 `bingwp://` 协议。网页把图片地址交给它，由它下载、保存并设置壁纸，随后静默退出。

```text
bingwp://set?src=<图片地址>,<备用地址>&name=<文件名>&target=<位置>
```

`target` 取值：

| 值 | 含义 |
|---|---|
| `home` | 桌面壁纸（默认，不传时按此处理） |
| `lock` | 锁屏壁纸 |
| `both` | 桌面和锁屏 |

实现细节：

- **Windows 桌面**：`SystemParametersInfo(SPI_SETDESKWALLPAPER)`，统一使用 Fill 模式并应用到所有显示器
- **Windows 锁屏**：优先调用 WinRT `LockScreen.SetImageFileAsync`；失败时回退到写入锁屏缓存并调整 `BackgroundType`
- **macOS**：AppleScript 遍历 `every desktop` 设置所有显示器与桌面；系统未开放第三方单独修改锁屏壁纸的接口，`lock` / `both` 会退化为桌面壁纸，锁屏是否显示由系统设置中的「在登录窗口中显示壁纸」决定

壁纸下载地址按顺序尝试：Bing 官方 UHD 链接 → 自建 UHD 镜像 → 项目预览图。

首次点击时浏览器会询问是否打开 `bingwp://` 链接，勾选「始终允许」后不再打扰。网页会记录「已安装」状态，之后直接调起协议；只有从未确认过的浏览器才会弹出安装引导。

详细构建与安装说明见 [`wallpaper-helper/README.md`](wallpaper-helper/README.md)。

## 📥 下载功能

网站支持高清图片下载，并提供按日期区间的批量下载功能，可打包为 ZIP。批量下载可选择预览图或 UHD 原图，最大可选月份数由环境变量控制。

## 🔔 网站通知

通知数据通过 JSONBin 提供，前端读取后展示。支持：

- 启用或停用通知
- 自定义标题与内容
- 设置链接及链接文字
- 自动关闭时间
- 用户手动关闭（关闭过的通知 ID 会记录在 localStorage，不再重复打扰）

## 🧭 详情页与 SEO

构建时，`prebuild` 脚本会读取固定数据源的 `data/index.json`，生成：

- `public/sitemap.xml`
- `public/robots.txt`
- 单张壁纸的独立静态页面

生成 Sitemap 需要能够访问数据源对应地址下的 `data/index.json`；正式部署时应将 `VITE_SITE_URL` 设置为最终对外访问的规范域名。

## 🛠️ 技术栈

- Vue 3、Vite 7、JavaScript、CSS
- Capacitor 9（Android App，Kotlin 原生插件）
- Go（桌面壁纸助手）
- zip.js（批量下载打包）、html-to-image（AI 故事导出）
- Node.js（构建、Sitemap 与静态页面生成）

## 💻 本地开发

建议使用当前受支持的 Node.js LTS 版本。

```bash
# 1. 克隆仓库
git clone https://github.com/chendada00/bing-wallpaper.git

# 2. 进入项目目录
cd bing-wallpaper

# 3. 安装依赖
npm install

# 4. 启动开发服务器
npm run dev

# 5. 生产构建（会先生成 Sitemap、壁纸页面，并准备助手安装包）
npm run build

# 6. 本地预览构建结果
npm run preview
```

构建流程：

```text
npm run build
  ├─ prebuild
  │   ├─ generate-sitemap.mjs          生成 sitemap.xml / robots.txt
  │   ├─ generate-wallpaper-pages.mjs  生成壁纸详情页与沉浸式页面
  │   └─ prepare-helper-downloads.mjs  从 GitHub Release 下载助手安装包
  └─ vite build
```

### Android App

```bash
npm run build:android
npx cap sync android
```

`CAPACITOR_BUILD=1` 时，`prepare-helper-downloads.mjs` 会跳过桌面助手安装包下载（App 不需要这些文件）。App 的打包与签名配置在 `android/` 目录下。

### 桌面壁纸助手

```bash
cd wallpaper-helper
./build.sh win     # Windows 主程序 + NSIS 安装包
./build.sh mac     # macOS 通用 App + ZIP
./build.sh all     # 两者都构建
```

助手发布使用 `.github/workflows/release-wallpaper-helper.yml`，在 main 分支手动触发并填写版本号与更新说明。发布后更新 `public/download/helper-release.json`，`npm run build` 会把安装包下载到站点目录。

## ⚙️ 环境变量

在项目根目录创建 `.env.local`（或按部署平台要求配置环境变量）。下面是示例，域名和凭据应替换为自己的配置：

```dotenv
# 壁纸数据源根地址，不需要在末尾添加斜杠
VITE_DATA_BASE_URL=https://bing-data.伴随.cn

# 正式网站地址，用于生成 sitemap.xml、robots.txt 和详情页 URL
VITE_SITE_URL=https://bing.伴随.cn

# UHD 高清镜像根地址，批量下载原图时使用
VITE_UHD_BASE_URL=https://bing-uhd.伴随.cn

# 批量下载最多可选的月份数，缺省为 3
VITE_BULK_DOWNLOAD_MAX_MONTHS=3

# JSONBin 通知数据的 API URL
VITE_JSONBIN_URL=https://api.jsonbin.io/v3/b/YOUR_BIN_ID

# JSONBin 只读 Access Key（示例占位符，不是可用密钥）
VITE_JSONBIN_ACCESS_KEY=YOUR_READ_ONLY_ACCESS_KEY
```

### 前端与构建变量

| 变量 | 是否需要 | 默认值 | 用途 |
|---|---|---|---|
| `VITE_DATA_BASE_URL` | 建议配置 | 内置数据源 | 壁纸数据仓库根地址，供月度 JSON、索引、AI 故事等读取 |
| `VITE_SITE_URL` | 部署时建议配置 | `https://bing.伴随.cn` | 生成 Sitemap、robots 及详情页 URL；必须为 HTTPS，只取 origin |
| `VITE_UHD_BASE_URL` | 建议配置 | `https://bing-uhd.伴随.cn` | 批量下载 UHD 原图时的镜像根地址 |
| `VITE_BULK_DOWNLOAD_MAX_MONTHS` | 可选 | `3` | 批量下载允许选择的最大月份数，前端与 App.vue 共用 |
| `VITE_JSONBIN_URL` | 使用远程通知时需要 | 无 | JSONBin 中通知数据对应的 API 地址 |
| `VITE_JSONBIN_ACCESS_KEY` | 使用远程通知时需要 | 无 | 读取通知数据时发送的只读 Access Key |

`VITE_DATA_BASE_URL`、`VITE_SITE_URL` 同时被前端运行时和构建脚本读取。构建脚本会先读 `process.env`，再读 `.env` 文件中的 `VITE_` 变量。

### 构建流程变量

| 变量 | 是否需要 | 用途 |
|---|---|---|
| `CAPACITOR_BUILD` | App 构建时设为 `1` | 跳过桌面助手安装包下载，Android 构建不需要 Windows / macOS 安装包 |

### GitHub Secrets（工作流使用）

| Secret | 使用的工作流 | 用途 |
|---|---|---|
| `PUSHPLUS_TARGETS` | `pushplus-bing-daily.yml` | PushPlus 推送目标配置，JSON 数组，每项包含 `name` / `token` / `topic` |
| `DEPLOY_TRIGGER_TOKEN` | `redeploy-on-data.yml` | 检出仓库并更新 `data-source.json` 中的数据源 SHA，需要有写权限的 token |

`pushplus-bing-daily.yml` 为手动触发工作流，读取 Bing 当日壁纸与数据仓库中的 AI 解读，通过 PushPlus 推送到配置的目标。`PUSHPLUS_TARGETS` 示例：

```json
[
  { "name": "微信", "token": "YOUR_PUSHPLUS_TOKEN", "topic": "" }
]
```

`redeploy-on-data.yml` 监听 `repository_dispatch` 的 `data_updated` 事件，校验上游 SHA 后更新 `data-source.json` 并触发重新构建，同时防止数据源回退。

### 🔐 环境变量安全说明

1. 所有 `VITE_` 变量都会在前端构建时暴露给浏览器。不要将数据库密码、Master Key、管理密钥或其他真正的服务端秘密放进这些变量。
2. 通知功能如继续由浏览器直接请求 JSONBin，应只使用权限尽可能小的只读 Access Key。更安全的方案是通过服务端代理读取通知，避免在前端暴露凭据。
3. `.env.local` / `.env` 应加入 `.gitignore`，不要提交实际密钥。如果 `.env` 已经被 Git 跟踪，需要先执行 `git rm --cached .env` 并提交变更。
4. 如果密钥曾经提交到仓库或出现在公开日志中，应在对应服务中撤销并重新生成，不能只靠删除文件解决历史泄露。
5. GitHub Secrets 只在工作流运行时注入，不会进入前端产物；修改后需重新运行工作流。
6. 修改托管平台的环境变量后，需要重新构建并部署，旧构建不会自动获得新值。

`.gitignore` 示例：

```gitignore
.env
.env.*
!.env.example
```

## 🌐 部署说明

本项目是静态前端，可以部署到支持 Vite 静态构建的平台，例如：

- Cloudflare Pages
- EdgeOne Pages
- Vercel
- Netlify
- GitHub Pages

部署前建议检查：

- [ ] `VITE_DATA_BASE_URL` 指向可公开访问的数据源
- [ ] `VITE_SITE_URL` 使用正式 HTTPS 域名
- [ ] `VITE_UHD_BASE_URL` 指向可访问的 UHD 镜像
- [ ] `VITE_BULK_DOWNLOAD_MAX_MONTHS` 符合预期
- [ ] 通知功能使用的 JSONBin URL 与只读 Access Key 匹配
- [ ] GitHub Secrets 已配置（`PUSHPLUS_TARGETS`、`DEPLOY_TRIGGER_TOKEN`）
- [ ] 平台环境变量已应用到当前部署环境，并重新触发构建
- [ ] `sitemap.xml`、`robots.txt` 和壁纸详情页已成功生成
- [ ] 浏览器 Network 面板中月度 JSON、预览图和详情图片请求均正常
- [ ] 如需桌面设壁纸，确认 `public/download/` 下的助手安装包可正常下载

如果使用独立的数据域名，数据服务需要正确提供跨域访问响应头。当前 `bing-data` 仓库通过 `_headers` 配置静态资源响应头；若改用其他托管服务，应确认该平台支持并正确应用相应配置。

## 🔗 相关链接

- 🌐 [在线网站](https://bing.xn--xpqp35o.cn/)
- 🗂️ [bing-data 数据仓库](https://github.com/chendada00/bing-data)
- 🖥️ [bing-uhd 高清图片仓库](https://github.com/chendada00/bing-uhd)
- 📦 [前端 GitHub 仓库](https://github.com/chendada00/bing-wallpaper)

## 📄 License

本项目使用 MIT License，详见仓库中的 `LICENSE` 文件。
