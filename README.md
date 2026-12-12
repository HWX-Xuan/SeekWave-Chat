# SeekWave Chat

把 DeepSeek 的回答变成可以动手试的手机界面。拖动曲线、调整齿轮、做随堂练习，或直接点回答里的选项继续对话。

独立 Android 客户端，采用 MIT 许可。使用自己的 DeepSeek API Key，手机直连官方接口。项目与 DeepSeek 官方无隶属关系。

<p>
<img width="23%" alt="深色对话首页" src="docs/welcome.png">
<img width="23%" alt="可拖动和缩放的函数图" src="docs/demo0.png">
<img width="23%" alt="齿轮传动实验" src="docs/demo5.png">
<img width="23%" alt="本地判题" src="docs/quiz.png">
</p>

## 开始使用

1. 从 [Releases](https://github.com/HWX-Xuan/SeekWave-Chat/releases) 下载测试 APK，或按下文自行构建。建议使用 Android 8 及以上和更新的 Android System WebView。
2. 打开「体验交互卡片」可离线试用八个示例。日后可从输入框右下方的「＋ → 互动示例」进入。
3. 点「连接 DeepSeek」，在手机上填入[自己的 API Key](https://platform.deepseek.com/api_keys)。保存后首次发送时验证。官方 API 按用量收费。
4. 开启「智能卡片」，试着问“画出 y = a sin(x) 和 y = cos(x)，让我拖动 a 观察变化”。普通聊天也可以单独开关深度思考。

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
- `src/Cards.jsx` 识别完整的 `dsh-ui` JSON 围栏，经过检查后交给 [dsh-genui](https://github.com/omdsh-dev/dsh-genui) 的 `/embed` 渲染器。无效内容保留原文。应用不执行模型返回的 JavaScript 或网页。
- `src/Plot.jsx` 复用插件的数学表达式解析器，并提供触摸平移、双指缩放、坐标读数、单轴伸缩、显隐、撤销、参数输入和全屏模式。
- `src/Lab.jsx` 扩展了齿轮传动和词语配对。内置 3D 图形使用本地 Three.js 资源，需要 WebGL。
- 点击带动作的按钮或多选提交会发起下一轮，模型可以为按钮指定与标题不同的提示词。输入框已有内容时追加到草稿。其他输入型动作先填入草稿。图形调整、计算和本地判题无需 API 请求。
- 预置交互是示范。实际回复能否生成适合的组件取决于模型输出，暂不支持联网搜索或任意网页运行时。

## 数据和权限

Android 端由 Keystore 保管 AES 密钥，用 AES-GCM 加密保存 API Key。应用私有存储中的聊天和界面状态没有单独加密。备份是含聊天正文、思考和图片的明文 JSON，不含 API Key。应用卸载前请从「设置 → 导出对话」保存备份。

发送时会上传本轮输入和当前对话的近期上下文，包括相关图片。历史思考过程不回传。打开外部链接、加载远程图片或使用系统语音输入时，相关服务会处理相应数据。请勿将密钥写入提示词、截图或 Issue。

## 从源码构建

准备 Node.js 22.20 或更高版本、JDK 17 或更高版本、Windows PowerShell 7、Android SDK Platform 35 和 Build Tools 35.0.0。将 `ANDROID_HOME` 指向 SDK，确保 `java`、`javac`、`jar` 和 `keytool` 在 PATH 中。

```powershell
npm ci --ignore-scripts
npm test
npm run build
./android/build.ps1
```

输出为 `out/SeekWave.apk`。构建脚本直接调用 AAPT2、javac、D8、zipalign 和 apksigner。首次构建在 `out/local.keystore` 生成本地测试签名，后续本地覆盖安装须保留同一签名。公开分发自己的版本请使用独立管理的发布密钥。

`npm run preview` 在本机启动浏览器预览，密钥仅留在页面内存。浏览器版受服务端跨域规则影响。`npm run smoke` 使用已安装的 Microsoft Edge，模拟接口返回并测试交互、历史和主题，无需真实密钥。

## 开源组件

项目代码遵循 [MIT](LICENSE)。第三方库保留各自的授权条款，构建时生成 `dist/licenses.txt`，应用内可在「设置 → 开源许可」查阅。主要依赖和集成范围见 [第三方说明](NOTICE.md)。
