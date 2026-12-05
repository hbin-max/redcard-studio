<h1 align="center">RedCard Studio</h1>

<p align="center"><a href="README.md">English</a> / <strong>简体中文</strong></p>

<p align="center"><strong>小红书图文创作工作台</strong><br>从选题和参考图出发，生成图文初稿，逐页编辑并导出整套卡片。</p>

<p align="center"><a href="#产品演示">产品演示</a> · <a href="#快速开始">快速开始</a> · <a href="#卡片类型">卡片类型</a> · <a href="#桌面端与移动端">桌面端与移动端</a> · <a href="#开发与构建">开发与构建</a></p>

## 产品演示

https://github.com/user-attachments/assets/faa6a9ba-c859-456d-ba10-4461b877fb5b

## 从选题到一篇图文笔记

RedCard Studio 面向制作产品测评、选购指南、护肤成分分析、读书笔记和实用教程的小红书创作者。输入主题和简短需求后，工作台会生成一组 3:4 卡片，以及备选标题、笔记正文和推荐标签。

可以上传参考图并选择内容场景，从封面开始逐页修改。用焦点视图检查单页，用平铺视图检查从封面到结论的阅读顺序。确认内容后，复制发布文案，再导出单张图片或整套卡片。

## 可以编辑什么

- **卡片编排**。新增、复制、移动或删除卡片，也可以只重新生成指定的一页。页码会随排序更新。
- **页内内容**。直接修改标题、文案、指标和署名。调整雷达评分时，可以立即看到图表变化。
- **视觉风格**。提供六套卡片主题和五套工作台配色。界面配色与卡片风格可以分别选择。
- **参考图片**。浏览器使用 Canvas 按颜色相似度和背景采样去除背景，可为主体添加柔和阴影。纯色且与主体反差明显的背景更容易处理，细碎边缘和透明物体适合在导出前放大检查。
- **发布文案**。在三套备选标题之间切换，并编辑正文和标签。生成的评分、成分点评与横评结论都需要用实际资料核对。
- **文件导出**。支持单张高清 PNG 或整套 ZIP，在浏览器中以 2.5 倍采样渲染卡片。导出后可将选定的图片和文案上传到发布平台。

## 卡片类型

| 卡片 | 用途 |
| --- | --- |
| **封面** | 用主题标题和参考图交代本篇内容。 |
| **雷达评分** | 从五个维度比较表现，支持调整评分。 |
| **成分分析** | 梳理主要成分、适用肤质和注意事项。 |
| **金句** | 展示带来源的摘录或核心观点，补充解读要点。 |
| **对比** | 并排呈现参数或功能差异。 |
| **细节** | 补充限制条件、注意事项和实用建议。 |
| **选购决策** | 说明使用场景、优缺点和适合的人群。 |
| **结语** | 整理行动清单、简短结论或讨论问题。 |

### 示例：做一期手机对比

先写清楚对比的两款手机，以及读者想解决的选购问题。用对比卡展示实测参数，用同一套标准为两款手机绘制雷达评分，再用细节卡补充标题没覆盖的注意事项。导出前按同一套标准核对结论卡和笔记文案。

## 快速开始

使用 Node.js 24。在仓库目录运行：

```bash
npm ci
npm run dev
```

打开 Vite 在终端打印的地址。要在本机查看生产构建：

```bash
npm run build
npm run preview
```

应用使用 React、TypeScript 和 Vite。内置模板可以在本地生成初稿。可选的在线模型会将输入文本和选中的参考图发送到已配置的 API，启用前可以先核对服务商的数据处理方式。

### 生成模式

可以用内置模板直接开始。配置 API 密钥后，生成服务会尝试调用兼容 Chat Completions 的接口。请求失败时，编辑器会显示提示并使用本地模板。抠图和 PNG 渲染由浏览器完成。

导出前，建议核对封面、对比卡和结论卡的数据。如果主体边缘复杂或文字接近画面边缘，可先导出单张 PNG 原尺寸检查，再按最终顺序打包整套卡片。

## 界面语言

在工作区顶部工具栏，可以切换简体中文和 English。应用会记住当前浏览器或客户端里的选择。切换只影响界面文案，草稿、卡片内容和小红书生成模板保留原有语言。

## 桌面端与移动端

Windows 便携版 ZIP 和 macOS 通用版 DMG 可在 [GitHub Releases](https://github.com/hbin-max/redcard-studio/releases/latest) 下载。

| 平台 | 使用方式 |
| --- | --- |
| **Windows** | 在浏览器中使用，或在支持的浏览器中安装 PWA。也可以从 [GitHub Actions](https://github.com/hbin-max/redcard-studio/actions) 下载对应的便携版构建产物。完整解压并保持启动器与 `dist` 目录同级。 |
| **macOS** | 在浏览器中使用，也可以通过 Safari 的「添加到程序坞」安装。仓库包含 macOS 打包任务，公开分发可能需要签名和公证。 |
| **Android** | 在支持的手机浏览器中安装，或自行构建仓库中的 Capacitor Android 工程。 |
| **iPhone 和 iPad** | 用 Safari 打开已部署的应用，在「分享」中选择「添加到主屏幕」。 |

从源码启动 Electron 桌面窗口：

```bash
npm run build
npm run desktop:run
```

在 Windows 上，先运行 `npm run build`，再运行 `npm run desktop:build-win` 构建便携版启动器。使用时将 `RedCard Studio.exe` 和 `dist/` 放在同一目录。在 macOS 上，先运行 `npm run build`，再运行 `npm run pack:mac`，生成的 DMG 和 ZIP 位于 `release/`。

准备 Android 工程时，安装 JDK 21 和 Android SDK Platform 36。项目参数见 [Android 构建配置](android/variables.gradle)。然后运行：

```bash
npm run mobile:sync
npx cap open android
```

可以在 Android Studio 构建 APK，或从成功的 [跨平台打包流程](.github/workflows/desktop-release.yml) 下载构建产物。PWA 安装和离线缓存取决于浏览器支持，以及部署是否正确提供 Web App Manifest 和 Service Worker。

## 开发与构建

[Windows 辅助脚本](scripts/windows/) 支持双击启动 Vite、为源码目录中的启动器创建桌面快捷方式、打开 Android Studio，以及把调试 APK 复制到仓库根目录。维护者可以使用其中的推送脚本，也可以在 [GitHub Actions](https://github.com/hbin-max/redcard-studio/actions) 手动触发打包。

```bash
npm test
npm run typecheck
npm run build
node test_diagnostics.cjs
```

- [应用入口与卡片编排](src/App.tsx) 管理编辑器状态和卡片顺序。
- [卡片渲染](src/components/CardView.tsx) 负责布局、行内编辑和雷达图。
- [生成服务](src/services/aiGenerator.ts) 负责生成初稿和重新生成单页。
- [图片抠图](src/utils/imageMatting.ts) 和 [导出工具](src/utils/exportHelper.ts) 负责浏览器端图像处理和文件生成。
- [代码架构索引](CODEBASE_INDEX.md) 和 [工程交接文档](HANDOFF_TO_CODEX.md) 记录项目结构、打包流程与实现细节。

项目采用 [MIT 许可证](LICENSE)。
