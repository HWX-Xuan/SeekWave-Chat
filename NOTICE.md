# 第三方项目与集成范围

| 项目 | 用途 |
| --- | --- |
| [omdsh-dev/dsh-genui](https://github.com/omdsh-dev/dsh-genui) · MIT | npm `@changfenhuang/dsh-genui@0.18.0` 的嵌入渲染器、校验器、事件上下文、SafeMath 和本地引擎资源。`src/primitives.jsx` 接管宿主代码块、JSON 展示和复制 |
| [React](https://github.com/facebook/react) · MIT | UI 与交互状态 |
| [react-markdown](https://github.com/remarkjs/react-markdown) 与 [remark-math](https://github.com/remarkjs/remark-math) · MIT | Markdown、表格、数学表达式 |
| [KaTeX](https://github.com/KaTeX/KaTeX) · MIT | 本地公式排版和字体 |
| [Lucide](https://github.com/lucide-icons/lucide) · ISC、MIT | 操作图标 |
| [fflate](https://github.com/101arrowz/fflate) · MIT | ZIP 读取 |
| [Floating UI](https://github.com/floating-ui/floating-ui) · MIT 和 [twitter-text](https://github.com/twitter/twitter-text) · Apache-2.0 | 插件渲染器依赖 |

`build.mjs` 从实际打包的模块及插件声明中汇集第三方许可与版权声明，随 Android 包提供。依赖版本由 `package-lock.json` 锁定。应用的波形标志由项目内矢量路径绘制。

参考了 [DSH Go](https://github.com/xian-Prototype/DSH-Go) 的移动端形态、[DeepChat](https://github.com/YanJiuWeiYuanHui/DeepChat) 的数据迁移能力和 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的导出结构。本项目没有打包这些应用或完整的 Harness 运行时。
