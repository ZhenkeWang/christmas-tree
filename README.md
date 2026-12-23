# 圣诞树 · Merry Christmas

一棵会发光的 3D 圣诞树：输入名字，灯光亮起，丝滑转场后看到 **名字 + Merry Christmas** 艺术字。
纯静态页面（HTML + CSS + Canvas 2D），无任何外部依赖与第三方脚本，字体全部自托管。

- 在线版：<https://zhenkewang.github.io/christmas-tree/>
- 本地版：<http://127.0.0.1:8787/>（双击 `start-local.bat` 启动）
- 分享链接：`https://zhenkewang.github.io/christmas-tree/?name=你的名字` —— 对方点开直接亮灯，不用再输入。

## 怎么用

1. 打开页面，输入名字（最多 12 个字），点「点亮圣诞树」。
2. 卡片淡出、暖光一闪，圣诞树从树顶到树根逐层点亮，星星爆出星屑；随后名字以毛笔艺术字、`Merry Christmas` 以手写花体依次浮现。
3. 拖动画面可以 360° 旋转 / 上下俯仰（带惯性），轻触画面会撒下一把星光；键盘 ← → ↑ ↓ 也可以旋转。
4. 底部三个按钮：
   - **保存卡片**：生成 1080×1440 的 PNG 祝福卡片（带日期、边框），适合直接发微信聊天框。
   - **分享给朋友**：手机端优先调起系统分享（可带图片 + 链接）；不支持时自动复制「祝福语 + 带名字的链接」并提示去微信粘贴。
   - **换个名字**：回到输入页，名字会保留，改完再点亮。

## 发到微信聊天框

`deliverables/` 里已经放好给「汪桢科」这一版的三件套，可直接发：

| 文件 | 说明 |
| --- | --- |
| `merry-christmas-wangzhenke.png` | 1080×1440 祝福卡片，2.3 MB，微信里点开最清晰 |
| `merry-christmas-wangzhenke.mp4` | 10 秒过程视频（输入名字 → 转场 → 亮灯 → 艺术字），720×1560，H.264，2.7 MB |
| `merry-christmas-demo.gif` | 同上的 330 宽 GIF，4.3 MB，聊天框里自动循环播放 |

- **发图片（最稳）**：点「保存卡片」→ 右上角菜单「在浏览器中打开 / 保存图片」，或长按预览图保存 → 微信聊天框里作为图片发送。图片是 1080×1440 竖版，聊天框缩略图和点开都清晰。
- **发链接**：点「分享给朋友」复制链接，或直接复制 `?name=你的名字` 的地址；对方在微信里点开就能看到你的专属圣诞树（微信内置浏览器同样能播放动画；分享按钮会退化为复制提示，属正常现象）。
- 微信里没有自定义分享卡片签名，卡片缩略图由页面首图 `assets/og-cover.jpg` 兜底；其它平台（iMessage / Telegram / X / Slack 等）会读取 Open Graph 信息。

## 本地运行

Windows：双击 `start-local.bat`（需要已安装 Python 3；会自动打开浏览器）。
macOS / Linux / Git Bash：

```bash
./start-local.sh
# 或
python3 -m http.server 8787 --directory site --bind 127.0.0.1
```

然后访问 <http://127.0.0.1:8787/>。保持终端窗口开着，`Ctrl+C` 停止。
也可以直接双击 `site/index.html` 以 `file://` 打开：动画、保存卡片都正常，仅「分享给朋友」会提示改用保存卡片。

## 已适配的细节

- **响应式**：竖屏手机（360×800、390×844、430×932 等）、横屏手机（844×390 紧凑布局：树在左、字和按钮在右）、平板横屏（1024×768）、桌面（1440×900 / 1920×1080）。
- **刘海屏 / 底部 Home 条**：布局读取 `env(safe-area-inset-*)`，标题与树自动上移、星星不会顶到状态栏，按钮避开底部指示条。
- **减少动态效果**：系统开启 `prefers-reduced-motion` 时降低旋转与闪烁节奏，保留完整画面。
- **无障碍**：输入框有 label / 错误提示 `role=alert`，弹窗有焦点管理与 Esc 关闭，装饰性元素 `aria-hidden`，支持键盘操作与跳转链接。
- **不收集任何数据**：名字只存在当前链接与页面内存里，不上传、不写 Cookie / localStorage。

## 自定义

| 想改什么 | 改哪里 |
| --- | --- |
| 默认日期 `25 · 12 · 2026` | `site/index.html` 的 `.intro__foot`；卡片底部在 `site/assets/js/app.js` 的 `drawFooter` |
| 分享标题 / 描述 | `site/index.html` 的 `<title>`、`meta description`、`og:*` |
| 卡片文件名 | `site/assets/js/app.js` 的 `posterFilename` |
| 分享文案 | `site/assets/js/app.js` 的 `handleShare`（`text` 变量） |
| 名字字数上限 | `site/assets/js/app.js` 的 `MAX_NAME`（同时改 `index.html` 输入框的 `maxlength`） |
| 颜色 / 光感 | `site/assets/js/app.js` 里的调色常量与 `drawTreeGlow`、`drawItems`；CSS 变量在 `style.css` 的 `:root` |
| 字体 | `site/assets/fonts/`（Ma Shan Zheng、Great Vibes、Cinzel 均为 SIL OFL 开源字体） |

## 目录结构

本地工作目录（`D:\DeepSeek Harness\christmas-tree`）：

```
christmas-tree/
├─ site/                     ← 网站本体，也是 GitHub 仓库的全部内容
│  ├─ index.html
│  ├─ manifest.webmanifest
│  └─ assets/{css,js,fonts,og-cover.jpg,icons,favicon.svg}
├─ tools/
│  ├─ shoot.py               ← Playwright 视觉回归 & 生成 OG 封面 / 图标
│  ├─ verify_public.py       ← 线上地址冒烟测试（手机 / 桌面 / 分享链接）
│  ├─ record_demo.py         ← 录一段手机端过程视频（输入 → 转场 → 亮灯）
│  ├─ build_fonts.py         ← 字体下载 / 子集化脚本
│  └─ subset_fonts.py
├─ src/fonts/                ← 字体源文件
├─ shots/                    ← QA 截图与录屏原始文件（不部署）
├─ deliverables/             ← 可直接发微信的卡片 PNG / MP4 / GIF
├─ start-local.bat / .sh
└─ README.md
```

GitHub 仓库 <https://github.com/ZhenkeWang/christmas-tree> 的根目录直接对应 `site/`（README 也复制了一份过去），因此 Pages 无需构建步骤，推送即发布。

## 部署

仓库根目录就是 `site/` 的内容，GitHub Pages 直接以 `main` 分支根目录发布：

```bash
# 在 site/ 目录内
git init && git add -A && git commit -m "Christmas tree"
git branch -M main
git remote add origin git@github.com:ZhenkeWang/christmas-tree.git
git push -u origin main
gh api -X POST repos/ZhenkeWang/christmas-tree/pages -f 'source[branch]=main' -f 'source[path]=/'
```

也可以把 `site/` 整个丢到任意静态托管（Vercel / Netlify / 对象存储 / 自己的服务器）。换域名后记得同步修改 `site/index.html` 里的 `canonical`、`og:url`、`og:image`、`twitter:image`。

## 视觉回归

```bash
pip install playwright && python -m playwright install chromium   # 本机也可直接使用已装 Chrome
python tools/shoot.py          # 本地视觉回归（需先启动本地服务）
python tools/verify_public.py  # 线上地址冒烟测试
```

`shoot.py` 会覆盖：手机竖屏全流程（输入 → 空值报错 → 转场 → 揭示 → 亮灯 → 卡片弹窗 → 返回）、桌面、横屏紧凑、平板、小屏、分享链接自动亮灯、复制提示、iPhone 安全区模拟；并重新生成 `og-cover.jpg` 与图标。`verify_public.py` 会真实打开线上地址，检查字体加载、控制台报错、失败请求、1080×1440 卡片与 `?name=` 自动亮灯。`record_demo.py` 用 Playwright 录屏（需先 `python -m playwright install ffmpeg`），再配合本机 ffmpeg 转 MP4 / GIF。输出在 `shots/`。

## 字体与素材许可

- **Ma Shan Zheng（马善政毛笔楷书）**、**Great Vibes**、**Cinzel**：SIL Open Font License 1.1，可免费商用与自托管。
- 圣诞树、雪花、星光、图标全部由 Canvas / SVG 现场绘制，无第三方图片素材。
