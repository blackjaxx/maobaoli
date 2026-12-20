<div align="right">
<details>
<summary><b>语言</b></summary>

- [English](README.en.md)
- **简体中文**

</details>
</div>

# 猫暴力 · 养猫日常 · 猫咪百科与流浪动物保护

**一只调皮美短虎斑的日常，和一份给新手铲屎官的养猫手册。**

记录 4 岁美短虎斑「猫暴力」的日常照片，顺便整理了一份猫咪百科、新手养猫技巧、常见病症速查和流浪动物保护科普。纯静态单页面，无框架、无构建，中英双语可切换。

[![在线访问](https://img.shields.io/badge/在线访问-blackjaxx.github.io-D96C2C?style=flat)](https://blackjaxx.github.io/maobaoli/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Stars](https://img.shields.io/github/stars/blackjaxx/maobaoli?style=flat)](https://github.com/blackjaxx/maobaoli/stargazers)

![首页](screenshot.jpg)

<img src="screenshot-mobile.jpg" width="300" alt="手机端">

## 快速开始

- **在线**：打开 <https://blackjaxx.github.io/maobaoli/>
- **本地**：直接双击 `index.html`，或在本目录启动一个静态服务器：

```bash
python3 -m http.server 8000
# 浏览器访问 http://localhost:8000
```

## 功能

- **中英双语**：页面右上角「中文 / EN」一键切换，英文语言包按需加载；`?lang=en` 可直接分享英文版，选择会记在浏览器里
- **我家猫**：基本档案、小传、爱好标签与精选瞬间、**成长记录**（按日期记录体重和备注，带体重趋势折线图；数据只存本机浏览器 `localStorage`，可删除单条）
- **照片墙**：8 张日常照片，点击打开灯箱大图，支持左右按钮与键盘 ←/→ 翻页、Esc / 点遮罩关闭；照片提供 WebP 两档（480w / 原始宽度）并按屏幕尺寸懒加载
- **猫咪百科**：21 条科普卡片（感官与生理 / 营养与饮食 / 行为与习惯 / 有趣冷知识）、猫语速查折叠卡（8 个常见信号）、**猫语小测试**（随机 6 题，答完给猫语等级）、猫年龄换算器、**养猫日历**（填生日生成疫苗 / 驱虫 / 绝育 / 体检时间表，可导出 `.ics` 到手机日历）、**危险食物速查**（30 种食物，搜索 + 禁食 / 慎喂 / 可以吃三档筛选）、8 个常见品种图鉴（按特点筛选）、**我适合养什么猫**（4 题推荐品种）、6 种重大疾病速览
- **保护流浪动物**：流浪现状与成因、六件可以做的事、遇到流浪动物的五步指引、领养前自测清单（进度条交互，可生成准备度卡片）、「为流浪动物助力」点赞
- **喂猫站**（独立页面 [`stray.html`](stray.html)）：本地优先的流浪猫投喂与 TNR 管理工具箱——投喂点与猫口档案（照片自动压缩存本机）、今日打卡与提醒、接力排班 / 交接卡 / 只读快照链接、TNR 看板（状态机 + 时间线 + 绝育率）、健康观察跟进、物资台账（库存 / 日均 / 补货提醒）、月度报告卡片、JSON 导出与合并；数据只存本机 `localStorage`
- **分享卡片**：猫语小测试成绩、领养准备度可一键生成 1080×1350 的分享图（Canvas 纯前端绘制，移动端优先走系统分享）
- **PWA**：带 manifest 与 Service Worker，可「添加到主屏幕」，断网也能打开已缓存的页面
- **养猫技巧**：新手养猫的六条心得
- **病症速查**：10 张卡片（9 类常见病症 + 家庭常备小药箱），可按部位筛选，每张卡按「识别 / 居家 / 就医」三级展开；另附就医红线清单
- **常见问题**：6 个新手高频疑问手风琴
- **访客统计**：页脚显示累计访问次数与访客设备数（近似，UV 按 localStorage 按设备去重）

## 多语言

页面文案以中文原文为 key，英文语言包在 `lang/en.js`，缺失的 key 自动回退中文。改完中文文案后跑一下校验工具：

```bash
node tools/i18n-check.mjs                    # 检查语言包覆盖、占位符与 HTML 标签是否一致
node tools/i18n-check.mjs --export keys.json # 导出待翻译 key 列表（交给翻译）
```

想加别的语言：在 `js/main.js` 的 `LANGS` 里加一项，新建 `lang/<code>.js`（格式照抄 `lang/en.js`），再跑一遍校验即可。

## 目录结构

```
maobaoli/
├── index.html          # 首页结构（首页 / 我家猫 / 照片墙 / 猫咪百科 / 保护流浪动物 / 养猫技巧 / 病症速查 / 常见问题 / 页脚）
├── stray.html          # 喂猫站：流浪猫投喂与 TNR 管理（独立页面）
├── css/style.css       # 设计令牌 + 首页全部样式
├── css/stray.css       # 喂猫站专属样式
├── js/main.js          # 首页照片数据、双语切换与全部交互
├── js/stray.js         # 喂猫站数据层、渲染、卡片与备份
├── lang/en.js          # 英文语言包（中文原文即 key，两个页面共用）
├── tools/i18n-check.mjs # 多语言校验脚本（扫描 index.html 与 stray.html）
├── manifest.webmanifest / sw.js  # PWA：应用清单与离线缓存
├── assets/
│   ├── favicon.svg     # 爪印站点图标
│   ├── icon-192.png / icon-512.png  # PWA 图标
│   ├── cat/            # 猫暴力本人出镜的 8 张照片（JPG 兜底）
│   └── cat/webp/       # 同 8 张照片的 WebP 两档：480w + 原始宽度
├── .github/ISSUE_TEMPLATE/  # Issue 模板（内容纠错 / 功能建议）
├── screenshot.jpg / screenshot-mobile.jpg / og.png
├── LICENSE
└── .nojekyll
```

## 常见修改

### 改照片 / 加照片
1. 把新照片放入 `assets/cat/`（建议最长边 ≤1600px，可用 macOS 自带 `sips -Z 1600 xxx.jpg` 压缩）。
2. 编辑 `js/main.js` 顶部的 `PHOTOS` 数组：增删条目或改 `cap`（图注）、`alt`（无障碍描述）即可，照片墙与「我家猫」版块的精选瞬间都会自动同步；改完中文记得在 `lang/en.js` 里补上对应的英文。
3. 首屏大图与档案配图固定引用 `photo-6-portrait.jpg` 和 `photo-8-lean.jpg`，想换图直接替换同名文件（或同步修改 `index.html` 中对应的 `<img src>`）。
4. 新增照片时，同步把两档 WebP 放进 `assets/cat/webp/`：`<name>-480.webp` 与 `<name>-<原宽>.webp`（如 `photo-9-new-480.webp`、`photo-9-new-1199.webp`），并在 `PHOTOS` 里补上 `webp` 和 `w` 字段；`<picture>` 会优先加载 WebP，JPG 作为兜底。

### 改猫咪档案 / 文案
- 档案表（名字、性别、年龄、品种、来历、性格）、小传、技巧卡片、FAQ、页脚文案都在 `index.html` 里，直接编辑；改完中文后运行 `node tools/i18n-check.mjs`，看看英文包缺哪条。

### 改配色 / 字体
- 设计令牌集中在 `css/style.css` 顶部的 `:root` 变量中，改一处全局生效。
- 标题衬线字体通过 Google Fonts 加载 Noto Serif SC，离线时自动回退系统字体。

## 计数服务说明

访问与助力计数使用免费公开服务 [Abacus](https://abacus.jasoncameron.dev/)（无需账号）：

- 命名空间 `maobaoli-v1`，键：`support`（助力）/ `pageviews`（访问次数）/ `visitors`（访客设备）
- 接口：`/hit/{ns}/{key}` 自增并返回总数；`/get/{ns}/{key}` 读取（键不存在返回 `{"error":"Key not found"}`，前端按 0 处理）
- 键名长度要求 3–64 字符；该服务无管理后台，如需清零只能更换键名或命名空间
- 仅记录点击/访问次数，不涉及个人身份信息

## 隐私

纯静态站点：无后端、无构建、无数据收集、无第三方统计。只有两类外部请求：计数服务 Abacus（访问次数与助力），以及切换语言时按需加载同站点的语言包 `lang/en.js`。语言偏好、成长记录和喂猫站的全部数据只存在你自己浏览器的 `localStorage` 里（不会上传，可在喂猫站「数据」里导出备份）；Service Worker 只缓存同源静态资源，用于离线打开。

## 反馈

科普内容有误、照片或档案想补充，或者想要新功能，欢迎开 Issue：

- [内容纠错](https://github.com/blackjaxx/maobaoli/issues/new?template=content-correction.md)
- [功能建议](https://github.com/blackjaxx/maobaoli/issues/new?template=feature-request.md)

## 说明

- 本站为个人养猫分享网站：照片均为博主实拍，养猫内容为个人经验分享，不构成医疗建议；猫咪健康问题请咨询专业兽医。
- 联系方式、社交媒体等处统一以「待补充」占位，可自行填写。

## 内容参考

- 档案健康字段（绝育/免疫/驱虫）与「封窗防坠楼」领养审核标准，参考了 GitHub 上开源的校园猫档案与领养小程序项目：[zhiiee/cats（流浪猫速查手册）](https://github.com/zhiiee/cats)、[rictt/cat-adoption](https://github.com/rictt/cat-adoption)
- 百科数据参考[维基百科「猫」「猫粮」「牛磺酸」「猫传染性腹膜炎」条目](https://zh.wikipedia.org/wiki/%E7%8C%AB)

## License

[MIT](LICENSE)
