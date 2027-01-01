# AmiStudy · 阿米诺斯语游乐场

> 披着“语言学习”外衣的新粗野主义（Neo-Brutalism）**阿米诺斯语（Aminoac）轻量网页玩具**——免登录即玩，3 秒触发第一次交互，1 分钟通关领**布津市（Bukinh）**签发搞笑等级证书，顺手发条暗号链接去考朋友！

**100% 纯静态前端（零后端依赖）**：内置完整翻译引擎、331 条官方核心词典、纯前端汉语倒放语音引擎与真人发音视频，构建 `dist/` 后可直接托管至 GitHub Pages、Cloudflare Pages、Vercel 或任意静态对象存储。

---

## 核心玩法：表面快餐，暗藏隐藏菜单

1. **首屏交互区（10 秒主菜）**
   - 默认镇站名句 `阿米诺斯!` → `Aminoac!`，实时支持任意中文转阿米诺斯语（**无调 / 古韵 / 音韵**三模式切换）。
   - **一键生成阿米语大名**：输入昵称自动生成阿米诺斯语译名与专属头衔，可直接带入证书生成器。
   - **🎬 听真人发音**：点击「生成我的阿米语大名」旁的「听真人发音」按钮，弹窗直接播放 `src/video/` 中的真人示范原声视频（支持多条切换）。
   - **🎲 黑话盲盒**：随机抽一句打工人/日常热梗，点按下方任意词块即可查看拼音镜像倒排过程。
2. **彩色按钮语音墙（1 分钟小食）**
   - 灵感来自 MyInstants 的 **20 键 3D 糖果色实体按钮**（打招呼 / 日常发疯 / 社交神器 / 官方玩梗四大分类）。
   - 每次点按触发实体塌陷手感 + 街机音效 + 真·汉语倒放发音 + Emoji 粒子爆裂 + 点击计数与吐槽弹幕。
3. **极速段位摸底考（轻量闯关）**
   - 5 道 40 秒内通关的趣味选择题（覆盖倒写原理、整句语序、布津市 `Bukinh`、`Aminoac` 的汉语拼音 `c = ts` 发音防坑、群聊暗号破译等），附带浮夸夸奖与爆笑吐槽。
4. **社交分享工坊（带走甜点）**
   - **布津市阿米诺斯语等级证书生成器**：填昵称实时渲染 1200×800 高清 `<canvas>` 搞笑奖状，一键下载 PNG 发群/朋友圈。
   - **阿米语暗号加密链接**：将任意悄悄话编码进 `?secret=...` 链接，好友打开先看到加密阿米语，点击「撕开封条」才揭晓原话。
5. **隐藏菜单（硬核档案馆）**
   - 位于右上角与页脚，点击呼出原生 `<dialog>` 弹窗：包含正经四步造词语法与布津市世界观、331 条官方词典实时检索与试听、多段双向翻译器，以及直达桌面/移动端完整版 [Aminoacteam/AminoacTranslate](https://github.com/Aminoacteam/AminoacTranslate) 的入口。

---

## 技术亮点

- **1:1 纯前端翻译内核（[src/engine/translator.ts](src/engine/translator.ts)）**
  - 完整复刻 [AminoacTranslate](https://github.com/Aminoacteam/AminoacTranslate) 核心规则：331 条官方核心词典最长匹配优先（[src/data/aminoac.json](src/data/aminoac.json)）、整句语境多音字拼音、词内 Unicode 字符簇倒序、整句跨逗号与多句词序翻转、成对括号/引号方向同步对调。
- **纯前端汉语倒放语音引擎（[src/engine/audio.ts](src/engine/audio.ts)）**
  - **内置高音质静态 MP3**：`public/audio/clips/` 预生成 38 条中文神经语音倒放整句与专名音频（其中 `Aminoac` 按汉语拼音语音，词尾 `c` 发清送气 `ts [tsʰ]`）。
  - **任意中文客户端实时倒放合成**：内置 411 个汉语拼音倒放音节图集（`public/audio/pinyin-atlas.mp3`），用户输入任何未预录的自定义中文时，浏览器通过 Web Audio API 实时切片拼接并平滑淡入淡出，全程离线/纯静态运行。
- **新粗野主义明暗双主题**：支持跟随系统 / 亮色 / 暗色切换，兼容 `prefers-reduced-motion` 与无障碍键盘/弹窗交互。

---

## 目录结构

```text
amistudy/
├── public/
│   ├── amilogo.png              # 站点图标与吉祥物
│   └── audio/
│       ├── clips/*.mp3          # 38 条内置整句与专名倒放音频
│       └── pinyin-atlas.mp3     # 411 个汉语拼音倒放音节图集
├── scripts/
│   ├── generate-audio.py        # 离线静态音频生成脚本（edge-tts + ffmpeg）
│   └── verify-engine.ts         # 45 项翻译对齐与语音调度校验脚本
├── src/
│   ├── components/              # 五段式玩法组件 + 真人视频弹窗 + 硬核档案馆
│   ├── data/                    # 官方词典、按钮墙/盲盒/题库与音频索引
│   ├── engine/                  # 翻译引擎、Web Audio 倒放合成器、暗号编解码
│   ├── styles/                  # Neo-Brutalist 设计令牌与组件样式
│   └── video/                   # 真人发音示范视频（H.264 + AAC）
├── index.html
├── package.json
└── vite.config.ts
```

---

## 本地开发与部署

### 环境要求
- Node.js 20+（推荐 22+）

### 常用命令

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 运行翻译内核与语音调度自检（45 项校验）
npx tsx scripts/verify-engine.ts

# 构建纯静态生产产物（输出至 dist/）
npm run build

# 本地预览生产构建
npm run preview
```

### 静态上云部署
`vite.config.ts` 已配置 `base: './'`，执行 `npm run build` 后将 `dist/` 目录直接上传或绑定至 GitHub Pages、Cloudflare Pages、Vercel、Netlify 即可运行，无需任何后端服务。

### 重新生成静态音频（可选）
若新增了按钮墙词条或盲盒句子，可在本地安装 `edge-tts`、`pypinyin` 与 `ffmpeg` 后重新运行：

```bash
python scripts/generate-audio.py
```

---

## 相关项目

- 完整桌面/移动端翻译器（支持离线真倒放导出、拼音转汉字 Viterbi 解码、PDF/DOCX/字幕批量翻译）：[Aminoacteam/AminoacTranslate](https://github.com/Aminoacteam/AminoacTranslate)
