# Bensz PPT 编辑器架构

## 现状分析

当前工作区 `/Volumes/2T01/Github/bensz-ppt` 只有 `Prompts.md` 和工作区配置，没有包管理器、可执行源码、测试或构建入口。

原型位于 `/Volumes/2T01/winE/PythonCloud/Agents/pipelines/ppt`，主要组成如下。

- `academic_report_01`、`teaching` 和 `case_report` 使用 Python 标准库生成静态 HTML 幻灯片。
- `scripts/generate_presentation.py` 从 `PPT.md` 生成 HTML，状态文件只记录源文件路径和 MD5。
- `styles/ppt_theme.css` 提供响应式页面、渐变主题、代码块、视频和打印样式。
- 生成后的 HTML 内联导航、缩放、键盘、触摸、视频播放器、图片灯箱和 SVG 图表逻辑。
- 页面结构以 `.deck`、`.slide`、`.wrap` 和媒体节点为主，元素没有统一 ID、类型或序列化协议。
- 原型的 PDF 交付依赖浏览器打印或 Python 转换脚本，不能直接编辑页面对象。

原型可迁移能力包括幻灯片导航、页码进度、键盘和触摸切换、缩放、图片灯箱、视频播放、SVG 趋势图、代码块样式、响应式布局和打印样式。缺失的能力包括可编辑文档模型、命令历史、选择与变换、图层和组合、资源生命周期、母版与主题对象、动画时间线、3D 适配层、插件注册和稳定 JSON schema。

迁移时需要注意，原型使用内联脚本和相对媒体路径，`PPT.md` 内容中包含 HTML 片段和外链，直接加载 HTML 只能作为只读兼容入口。新系统把相对资源统一转为资源引用，把可识别的文本、图片、SVG、视频和音频转换为元素。无法识别的节点保留为 `unknown` 元素，以便再次导出或由插件处理。

## 分层设计

```text
Presentation / Slide / Element
        │
CommandManager + HistoryManager + SelectionManager
        │
Renderer (DOM/SVG/Canvas/WebGL adapter)
        │
InteractionManager      ResourceManager      Importer/Exporter
        │                         │
        └──────── PluginManager ──┘
```

文档模型只保存纯 JavaScript 数据，渲染器不修改模型。命令负责一次可撤销的状态变化，历史管理器只保存快照。资源管理器使用引用计数和 URL 去重，渲染器在元素卸载时释放资源。交互层把指针、键盘和触摸事件转换为选择或命令，不依赖具体 UI 框架。

## 模块职责

| 模块 | 责任 | 生命周期和错误恢复 |
| --- | --- | --- |
| `model` | 文档、页面、主题、布局、元素、动画和过渡 | 创建时校验默认值，反序列化时迁移 schema，未知类型保留 |
| `commands` | 命令执行、撤销、重做、批量事务 | 命令失败时回滚事务，历史记录限制长度 |
| `selection` | 单选、多选、选择框和锁定过滤 | DOM 销毁后清理 ID，空选择是稳定状态 |
| `renderer` | DOM/SVG/Canvas 视觉输出和脏区域更新 | 单个元素渲染失败显示错误占位，不阻断页面 |
| `interaction` | 拖拽、缩放、旋转、吸附、快捷键 | 指针中断时结束当前手势，保持模型最后一致状态 |
| `resources` | 图片、视频、音频、3D 资源缓存和释放 | 加载失败记录状态，可重试，引用归零时释放 |
| `io` | JSON、SVG、Canvas、HTML 迁移和扩展点 | schema 迁移失败返回可读错误，不覆盖原输入 |
| `model3d` | glTF/GLB 加载、缓存、控制器和回退 | WebGL/加载错误显示占位或海报帧 |
| `plugins` | 自定义元素、渲染器、导入器、导出器 | 插件安装失败隔离，卸载恢复注册表 |

## 性能策略

- 核心库为 ES2022 模块，`Model3DLoader`、DOM 交互和导出器按需导入。
- DOM 渲染器通过 `requestAnimationFrame` 合并变更，只更新脏元素。
- 缩略图使用 `IntersectionObserver` 延迟渲染，示例编辑器只创建可见缩略图。
- 图片、视频和 3D 资源通过 `ResourceManager` 去重并引用计数，切换页面时释放零引用资源。
- 3D 加载采用 `fetch` 流进度回调，模型控制器与渲染引擎解耦，默认使用 2D 海报回退。
- 大文档建议按页面分片保存，未来可将 SVG/Canvas 导出和缩略图生成转移到 Worker/OffscreenCanvas。

## 当前实现边界

本次交付提供可运行的 DOM 编辑器、完整 JSON 模型、命令历史、基础元素、表格/图表 SVG、媒体元素、导入导出接口和引擎无关的 3D 模块。PDF、真正的 WebGL 模型绘制和复杂路径编辑通过稳定的扩展点暴露，示例使用 2D 海报回退，避免强制引入重量级引擎。

