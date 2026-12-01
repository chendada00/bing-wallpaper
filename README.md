# 🖼️ Bing Wallpaper

<div align="center">

**Bing 每日壁纸收藏、浏览、搜索与色彩探索**

[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

🌐 **在线网站：** [bing.伴随.cn](https://bing.伴随.cn)  
🗂️ **壁纸数据：** [bing-data.伴随.cn](https://bing-data.伴随.cn)  
🖥️ **UHD 高清图片：** [bing-uhd.伴随.cn](https://bing-uhd.伴随.cn)

<img src="https://random.xn--xpqp35o.cn/random?dir=bing" width="80%" style="border-radius: 10px"/>

</div>

---

## ✨ 项目简介

`bing-wallpaper` 是一个 Bing 每日壁纸收藏与浏览网站，基于 Vue 3 和 Vite 构建，采用静态部署架构。

网站持续收录 Bing 每日壁纸，并提供历史浏览、关键词搜索、日期搜索、颜色搜索、高清查看、下载、色彩分析等功能，让用户能够更方便地发现、浏览和收藏喜欢的壁纸。

整个系统由三个仓库组成：

| 仓库 | 职责 |
|---|---|
| [`bing-wallpaper`](https://github.com/chendada00/bing-wallpaper) | 前端页面、搜索、详情页、SEO |
| [`bing-data`](https://github.com/chendada00/bing-data) | 月度 JSON、历史索引、预览图、Base64 与颜色分析数据 |
| [`bing-uhd`](https://github.com/chendada00/bing-uhd) | UHD 高清图片镜像 |

## 🚀 功能一览

- 🗓️ 按日期浏览 Bing 每日壁纸，支持按月份加载历史内容
- 🔎 关键词搜索、日期搜索与全历史搜索
- 🌈 按颜色筛选壁纸
- 🎨 图片主色调提取与颜色展示
- 🧬 首页色彩指纹，快速了解图片的色彩组成
- 📊 详情页 HSV 颜色分布分析
- 🖼️ 每张壁纸拥有独立详情页
- 🔍 高清图片查看
- ⬇️ 高清原图下载
- 🖥️ 一键设为壁纸，快速使用喜欢的图片
- 📦 支持批量下载壁纸
- ⚡ 使用预览图和 Base64 模糊占位，优化图片加载体验
- 📱 适配桌面端与移动端
- 🔔 通知提示组件，支持公告、链接、手动关闭与自动关闭
- 🔍 自动生成 `sitemap.xml` 与 `robots.txt`
- 🧭 为单张壁纸生成独立 URL，便于搜索引擎发现与收录

## 🧩 三个仓库如何协作

```text
Bing 每日壁纸
      │
      ▼
┌─────────────────────┐
│      bing-data      │
│ 月度 JSON / 索引     │
│ preview / Base64    │
│ 主色调 / HSV 直方图  │
└──────────┬──────────┘
           │ 提供数据与预览资源
           ▼
┌─────────────────────┐       ┌─────────────────────┐
│   bing-wallpaper    │──────▶│       bing-uhd      │
│     Vue 前端网站     │ 高清图 │     UHD 图片镜像     │
└─────────────────────┘       └─────────────────────┘
```

- **前端：** `https://bing.伴随.cn`
- **数据：** `https://bing-data.伴随.cn`
- **UHD：** `https://bing-uhd.伴随.cn`

前端负责页面展示、搜索、图片交互与壁纸详情页面生成，数据仓库负责历史数据及颜色分析，UHD 仓库负责高清图片资源。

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

实际回退行为以对应页面组件实现为准。

`base64` 是小尺寸占位资源，不是 UHD 原图，也不应作为高清下载地址。通过预览资源和 Base64 占位，可以减少图片加载过程中产生的空白感，改善浏览体验。

## 🗂️ 数据加载与历史搜索

默认数据源为：

```text
https://bing-data.伴随.cn
```

数据按照年份和月份拆分：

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

普通浏览模式按照月份逐步加载数据，用户可以持续浏览历史壁纸，而不需要一次性下载全部历史数据。

### 全历史搜索

全历史搜索采用轻量索引与月度数据相结合的方式：

```text
用户输入搜索条件
       │
       ▼
读取 data/index.json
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
进行最终匹配并展示结果
```

全历史索引主要包含日期、标题和描述等轻量信息。

找到匹配日期后，前端再加载相关月份的数据，避免为了搜索历史壁纸而一次性下载所有月度 JSON。

这种方式能够在保持静态部署架构的情况下，支持较大规模的历史壁纸搜索。

## 🎨 色彩指纹与 HSV 颜色分布

每张壁纸保存主色调数据以及 HSV 颜色直方图，用于颜色展示、颜色搜索与图片色彩分析。

当前 HSV 颜色分布包含：

```text
Hue（色相）            12 桶
Saturation（饱和度）    3 桶
Value（明度）           3 桶

12 × 3 × 3 = 108 个颜色区域
```

### 首页：色彩指纹

首页使用简化的色彩指纹展示图片的整体色彩组成，方便用户快速了解图片的色彩特征。

色彩指纹用于概览图片颜色分布，不需要用户理解完整的 HSV 数据结构。

### 详情页：颜色分布

详情页展示更完整的 108 个 HSV 色彩区域，用于观察不同色相、饱和度和明度区间的颜色分布情况。

### 重要说明

颜色分布统计的是整张图片中不同 HSV 色彩区域的像素数量，并不代表原图的空间位置。

例如，颜色分布图中的左上角格子不等于原始图片的左上角。每一个格子代表的是一个颜色分类区间，而不是图片中的一个位置。

颜色分析可以帮助用户了解：

- 图片主要由哪些颜色组成
- 不同色相的分布情况
- 不同饱和度的颜色比例
- 不同明度的颜色比例
- 图片的整体色彩特征

具体的色彩指纹及颜色分布展示形式以页面当前实现为准。

## 🖼️ 壁纸详情与高清查看

每张壁纸拥有独立详情页面，用户可以通过对应的页面查看图片相关信息。

详情页面主要包含：

- 壁纸原图与高清查看
- 壁纸日期、标题及相关描述
- 图片主色调
- 颜色分布分析
- 高清图片下载
- 一键设为壁纸

独立详情页使每张壁纸拥有单独的访问地址，方便分享、收藏和搜索引擎索引。

## 🖥️ 一键设为壁纸

网站新增一键设为壁纸功能，方便用户将喜欢的 Bing 每日壁纸作为自己的桌面壁纸。

在壁纸页面中，可以通过对应的功能入口快速使用当前壁纸。

该功能旨在减少用户手动寻找和保存图片的操作步骤，让壁纸收藏与使用更加便捷。

具体操作方式及适用环境以页面功能实现为准。

## 📥 下载功能

网站支持高清图片下载，并提供批量下载功能。

用户可以下载喜欢的单张壁纸，也可以通过批量下载功能一次性获取多张壁纸，方便本地收藏、整理及使用。

图片资源与结构化数据分开管理，高清图片通过独立的资源地址加载。

## 🔔 网站通知

网站支持通过远程通知数据展示公告或网站说明。

通知支持以下功能：

- 启用或停用通知
- 自定义通知标题与内容
- 设置通知链接及链接文字
- 设置自动关闭时间
- 用户手动关闭通知

通知数据通过 JSONBin 提供，前端根据配置读取并展示。

通知功能主要用于网站公告、功能更新、站点说明以及相关链接展示。

## 🧭 详情页与 SEO

每张壁纸使用独立路径，例如：

```text
/wallpaper/2026-09-23
```

构建时，`prebuild` 脚本会读取数据仓库的 `data/index.json`，生成：

- `public/sitemap.xml`
- `public/robots.txt`

独立壁纸页面与 Sitemap 有助于搜索引擎发现和索引历史壁纸页面。

### Sitemap 生成要求

生成 Sitemap 时必须能够访问 `VITE_DATA_BASE_URL` 对应地址下的 `data/index.json`。

部署正式站点时，应将 `VITE_SITE_URL` 设置为最终对外访问的规范域名，否则生成的站点地图地址可能不正确。

## 🛠️ 技术栈

- Vue 3
- Vite 7
- JavaScript
- CSS
- Node.js（运行构建与 Sitemap 生成脚本）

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

# 5. 生产构建（会先生成 Sitemap 与 robots.txt）
npm run build

# 6. 本地预览构建结果
npm run preview
```

## ⚙️ 环境变量

在项目根目录创建 `.env.local`（或按部署平台要求配置环境变量）。

下面是示例，域名和凭据应替换为自己的配置：

```dotenv
# 壁纸数据源根地址，不需要在末尾添加斜杠
VITE_DATA_BASE_URL=https://bing-data.伴随.cn

# 正式网站地址，用于生成 sitemap.xml 和 robots.txt
VITE_SITE_URL=https://bing.伴随.cn

# JSONBin 通知数据的 API URL
VITE_JSONBIN_URL=https://api.jsonbin.io/v3/b/YOUR_BIN_ID

# JSONBin 只读 Access Key（示例占位符，不是可用密钥）
VITE_JSONBIN_ACCESS_KEY=YOUR_READ_ONLY_ACCESS_KEY
```

### 变量说明

| 变量 | 是否需要 | 用途 |
|---|---|---|
| `VITE_DATA_BASE_URL` | 建议配置 | 数据仓库根地址；不配置时前端使用默认数据源 |
| `VITE_SITE_URL` | 部署时建议配置 | 正式站点 URL，供 Sitemap 与 robots 文件生成脚本使用 |
| `VITE_JSONBIN_URL` | 使用远程通知时需要 | JSONBin 中通知数据对应的 API 地址 |
| `VITE_JSONBIN_ACCESS_KEY` | 使用远程通知时需要 | 读取通知数据时发送的 Access Key |

### 🔐 环境变量安全说明

1. 所有 `VITE_` 变量都会在前端构建时暴露给浏览器。不要将数据库密码、Master Key、管理密钥或其他真正的服务端秘密放进这些变量。
2. 通知功能如继续由浏览器直接请求 JSONBin，应只使用权限尽可能小的只读 Access Key。更安全的方案是通过服务端代理读取通知，避免在前端暴露凭据。
3. `.env.local` 应加入 `.gitignore`，不要提交实际密钥。`.gitignore` 只会阻止未跟踪文件被加入 Git；如果 `.env` 已经被 Git 跟踪，需要先执行 `git rm --cached .env` 并提交变更。
4. 如果密钥曾经提交到仓库或出现在公开日志中，应在对应服务中撤销并重新生成，不能只靠删除文件解决历史泄露。
5. 修改托管平台的环境变量后，需要重新构建并部署，旧构建不会自动获得新值。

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
- [ ] `VITE_SITE_URL` 使用正式域名
- [ ] 通知功能使用的 JSONBin URL 与只读 Access Key 匹配
- [ ] 平台环境变量已应用到当前部署环境，并重新触发构建
- [ ] `sitemap.xml` 和 `robots.txt` 已成功生成
- [ ] 浏览器 Network 面板中月度 JSON、预览图和详情图片请求均正常

如果使用独立的数据域名，数据服务需要正确提供跨域访问响应头。

当前 `bing-data` 仓库通过 `_headers` 配置静态资源响应头；若改用其他托管服务，应确认该平台支持并正确应用相应配置。

## 🔗 相关链接

- 🌐 [在线网站](https://bing.伴随.cn)
- 🗂️ [bing-data 数据仓库](https://github.com/chendada00/bing-data)
- 🖥️ [bing-uhd 高清图片仓库](https://github.com/chendada00/bing-uhd)
- 📦 [前端 GitHub 仓库](https://github.com/chendada00/bing-wallpaper)

## 📄 License

本项目使用 MIT License，详见仓库中的 `LICENSE` 文件。
