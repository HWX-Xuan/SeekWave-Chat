# SeekWave Chat

把 DeepSeek 的回答变成可以动手试的手机界面。拖动曲线、调整齿轮、做随堂练习，或直接点回答里的选项继续对话。

独立 Android 客户端，采用 MIT 许可。使用自己的 DeepSeek API Key，手机直连官方接口。项目与 DeepSeek 官方无隶属关系。

<p>
<img width="23%" alt="深色对话首页" src="docs/welcome.png">
<img width="23%" alt="可拖动和缩放的函数图" src="docs/demo0.png">
<img width="23%" alt="齿轮传动实验" src="docs/demo5.png">
<img width="23%" alt="线性变换实验" src="docs/demo7.png">
</p>

## English

SeekWave Chat is an independent Android client for DeepSeek. Download the test APK from [Releases](https://github.com/HWX-Xuan/SeekWave-Chat/releases), then tap **English** at the top of the welcome screen or open **＋ → 设置 (Settings) → 语言 (Language) → English**. Try the offline examples or enter your own DeepSeek API key. API calls are billed by DeepSeek. Export your chats before uninstalling. [English demo](docs/english-demo.png) · [Sample exported image](docs/shared-card.png)

## 开始使用

1. 从 [Releases](https://github.com/HWX-Xuan/SeekWave-Chat/releases) 下载测试 APK，或按下文自行构建。建议使用 Android 8 及以上和更新的 Android System WebView。
2. 打开「体验交互卡片」可离线试用九个示例。日后可从输入框右下方的「＋ → 互动示例」进入。
3. 未连接时可在首页顶部直接切换中文和英文。点「连接 DeepSeek」，在手机上填入[自己的 API Key](https://platform.deepseek.com/api_keys)。保存后首次发送时验证。官方 API 按用量收费。
4. 「＋ → 交互卡片频率」默认按需，复习、绘图、实验时优先给一个可操作的示例。结合最近两次回答减少连续出卡，明确要求再练一道或画图时可继续。同一回答里多出的独立交互默认折叠。二阶矩阵实验可直接拖动列向量，观察行列式符号和面积。判断复用当前请求，不额外调用模型。改为「高」可使用早期版本的频率，也可关闭。
5. 从「＋ → 设置 → 语言」选择简体中文、English 或跟随系统。默认中文，跟随系统时非中文环境使用英文。切换会保存在本机，已有聊天和导入的内容保留原文。新回复优先沿用你提问时的语言。

## 对话技巧

- 在首页或聊天正文右滑查看历史，左滑返回。点右上角加号新建对话，已在首页时保留草稿。生成过程中不自动滚动，点向下箭头可跳到最新回复。
- 点用户气泡修改，长按选字。重发和重新生成时在原会话内创建可切换的版本，版本号两侧的箭头可恢复对应的后续对话。主动点分支图标才会另建独立会话。分享时可按轮次多选、复制文本、调用系统分享或生成白底长图。复制回答或分享文本时保留代码和列表，时间线等卡片转成可读文本。分享长图保留 Markdown 排版和卡片的静态画面，包含选中回答里的卡片输入值，请先检查预览。未加载的旧消息按初始状态渲染，用户上传的附件以占位符显示，不包含思考过程。在无法渲染富文本的 WebView 上会提示并生成文字版长图。[查看示例长图](docs/shared-card.png)
- 点击思考按钮调节 0 至 1 的强度。0 关闭，其余数值映射到最近的 Low、Medium、High、Ultra 档位，发送 low、medium、high、max。[官方思考模式](https://api-docs.deepseek.com/zh-cn/guides/thinking_mode/) 将 medium 按 high 执行。思考区支持 Markdown、数学公式和代码块。思考文字逐渐显现，超出预览高度后显示最近几行。点标题展开后，搜索、浏览和页内查找按调用顺序显示，点来源行可查看链接。向上翻阅时标题吸顶。正在思考时再点标题会回到实时预览，已思考完毕时再点会收起详情。
- 点搜索按钮开关智能搜索，长按可选关闭、智能或联网。两种联网模式默认只用[模型的服务端工具](https://api-docs.deepseek.com/zh-cn/guides/web_tools/)，工具本身不按次收费，网页内容参与模型 Token 计费。智能模式让模型按需查阅，联网模式明确要求模型先查再答，是否调用仍由模型决定。支持按编号追问“打开第 2 条来源”。
- 长按搜索按钮可开启「额外调用独立 API」，默认关闭。启用后，客户端在联网时可先调用[独立搜索与网页抓取](https://api-docs.deepseek.com/zh-cn/guides/search/)，每次成功的独立搜索或抓取另计 0.005 元。最多预读 3 个指定链接，或在联网搜索及智能模式核查原文时补读前 2 条结果，每页最多附上前 18,000 个字符。查询可能包含近期用户消息片段。时效问题请核对来源和日期。
- 每条回复下的钱包图标显示输入缓存、输出、独立搜索与抓取和上下文占用。按请求时间和[官方 Flash 价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)估算，未处理节假日减免和赠送余额。设置里可以查余额、跳转充值、开启常驻 Token 统计或自动更新。两个开关默认关闭。
- 开启自动更新后，Android 客户端在启动或切回前台时每六小时最多检查一次 GitHub Releases，包含测试版。下载后校验摘要、应用 ID、版本与签名，再由系统请求安装确认。检查更新不会向 GitHub 发送对话或密钥。
- 在「＋ → 相册」可多选并追加图片。点击待发送图片可预览、拖动裁剪框和四角，只改变发送副本。本地压缩后使用 [Base64 内联图片](https://api-docs.deepseek.com/zh-cn/guides/vision/)，每次请求最多 600 张，48 MiB 请求体中预留约 1 MiB 给协议和提示，实际可选数量取决于图片大小和设备内存。

模型采用 [DeepSeek 官方模型名](https://api-docs.deepseek.com/quick_start/pricing/) `deepseek-flash`，以 [V4.1 Flash 1017](https://api-docs.deepseek.com/news/news261017/) 为适配基准。官方可能更新同一名称指向的版本。通过 `/chat/completions` 接收 SSE 流，思考过程单独折叠。可以停止、重试、复制或调用系统朗读。发送支持相册图片和小型文本文件。系统相机入口使用返回的预览图，精细图纸建议选取相册原图。语音识别和朗读需要系统服务支持。

## 带上旧对话

在「＋ → 导入对话」选择文件。预览会列出会话标题、消息数、重复和跳过数量。确认后写入本地数据库，再从左侧历史栏选择会话继续对话。

| 输入 | 可恢复的内容 |
| --- | --- |
| DeepSeek v3 导出 ZIP | `chat_sessions/*.json` 的当前分支、请求、回答、思考和可读的单图附件 |
| DeepSeek 旧版 / ChatGPT | `conversations.json`、分卷 ZIP、常见 `mapping` 消息树中的文本 |
| SeekWave Chat JSON / 通用消息列表 | 标题、角色、正文、思考、内嵌图片和置顶标记 |

每次最多读取 64 MiB，选取的解压内容上限为 96 MiB。按消息角色、正文和图片去重。分支取当前叶节点，DeepSeek 缺少有效当前节点时取最大消息编号。分支之外的记录、历史工具调用、部分富媒体和非图片附件不会完整还原。建议保留原始导出文件。以 [DeepChat 的 ZIP 兼容目标](https://github.com/YanJiuWeiYuanHui/DeepChat) 和 [DeepSeek Harness 的导入格式](https://github.com/deepseek-ai/deepseek-harness/blob/master/.agents/notes/implemented/feature/2026-11-11-deepseek-chat-export-import.md) 为参考，导入器独立实现。

## 交互原理

- `src/model.js` 给模型提供精简的组件说明和示例。普通文本使用 Markdown、GFM 表格和 KaTeX。
- `src/Cards.jsx` 和 `src/progressive.js` 在 `dsh-ui` JSON 围栏生成期间逐步显示已经完整的组件，经过检查后交给 [dsh-genui](https://github.com/omdsh-dev/dsh-genui) 的 `/embed` 渲染器。无效内容保留原文。应用不执行模型返回的 JavaScript 或网页。
- `src/Plot.jsx` 复用插件的数学表达式解析器，并提供触摸平移、双指缩放、坐标读数、单轴伸缩、显隐、撤销、参数输入和全屏模式。
- `src/Lab.jsx` 扩展了齿轮传动和词语配对。浏览器可用本地 Three.js，Android 通过 `src/scene.js` 正交投影展示三维物体，支持旋转、缩放与三视图。
- 点击带动作的按钮或多选提交会发起下一轮，模型可以为按钮指定与标题不同的提示词。输入框已有内容时追加到草稿。其他输入型动作先填入草稿。图形调整、计算和本地判题无需 API 请求。
- `src/Rich.jsx` 支持图文表格、网格、图形题、时间线状态、彩色进度和参数化 SVG。SVG 使用图片模式，数值表达式通过受限数学解析器处理。实际生成的组件取决于模型输出。

## 数据和权限

Android 端由 Keystore 保管 AES 密钥，用 AES-GCM 加密保存 API Key。应用私有存储中的聊天和界面状态没有单独加密。备份是含聊天正文、思考和图片的明文 JSON，不含 API Key。应用卸载前请从「设置 → 导出对话」保存备份。

发送时会上传本轮输入和当前对话的近期上下文，包括相关图片。联网开启时，为便于追问，含 DeepSeek 阅读签名的回复会连同原始工具步骤及相关思考回传给 DeepSeek。备份只保留可见的联网记录，不导出该签名。打开外部链接、加载远程图片或使用系统语音输入时，相关服务会处理相应数据。请勿将密钥写入提示词、截图或 Issue。

## 从源码构建

准备 Node.js 22.20 或更高版本、JDK 17 或更高版本、Windows PowerShell 7、Android SDK Platform 35 和 Build Tools 35.0.0。将 `ANDROID_HOME` 指向 SDK，确保 `java`、`javac`、`jar` 和 `keytool` 在 PATH 中。

```powershell
npm ci --ignore-scripts
npm test
npm run build
./android/build.ps1
```

输出为 `out/SeekWave.apk`。构建脚本直接调用 AAPT2、javac、D8、zipalign 和 apksigner。Windows 发布构建可在不入库的 `android/signing.local` 中填写外部签名目录的绝对路径。目录应含 `release.jks`（别名 `release`）及当前账户用 `ConvertFrom-SecureString` 保存的 `password.dpapi`。请另行备份密钥和口令，DPAPI 文件依赖本机账户。未配置路径时，首次构建在 `out/local.keystore` 生成本地测试签名，后续本地覆盖安装须保留同一签名。公开分发自己的版本请使用独立管理的发布密钥。

`npm run preview` 在本机启动浏览器预览，密钥仅留在页面内存。浏览器版受服务端跨域规则影响。`npm run smoke` 使用已安装的 Microsoft Edge，模拟接口返回并测试交互、历史和主题，无需真实密钥。

## 开源组件

项目代码遵循 [MIT](LICENSE)。第三方库保留各自的授权条款，构建时生成 `dist/licenses.txt`，应用内可在「设置 → 开源许可」查阅。主要依赖和集成范围见 [第三方说明](NOTICE.md)。
