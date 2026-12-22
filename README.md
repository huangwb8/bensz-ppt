# Bensz PPT

无框架、可扩展的浏览器类 PPT 核心库和基础编辑器示例。核心 API 使用 ES2022 模块，模型、命令、渲染、交互、资源和导入导出彼此独立。

## 快速开始

```bash
npm install
npm run build
npm run dev
```

浏览器打开 `http://localhost:4173/`。构建产物在 `dist/`，类型声明与 JavaScript 模块一同生成。测试和基准测试命令如下。

3D 适配层示例位于 `examples/model3d.html`，它演示 glTF/GLB 加载、进度状态、错误回退、鼠标旋转和滚轮缩放。

```bash
npm test
npm run benchmark
```

## API 示例

```js
import { Presentation, Slide, TextElement, DOMRenderer } from 'bensz-ppt';

const presentation = new Presentation({ metadata: { title: '演示' } });
const slide = presentation.addSlide(new Slide());
slide.addElement(new TextElement({ text: '标题', x: 80, y: 80, width: 600, height: 80 }));
new DOMRenderer(document.querySelector('#canvas')).render(presentation, slide.id);
```

## 功能范围

- 页面创建、删除、复制、移动和排序
- 文本、形状、线条、图片、SVG、表格、图表、音视频、组合和 3D 元素
- 几何变换、透明度、边框、圆角、渐变、阴影字段、锁定、图层和基础吸附
- 选择、多选、对齐、分布、快捷键、撤销和重做
- 主题、母版、布局、备注、动画和页面过渡数据
- JSON schema 版本、未知元素保留、插件注册、SVG/Canvas 导出扩展点
- glTF/GLB 异步加载、缓存、进度、控制器、播放控制、触摸旋转缩放和海报回退

复杂 PDF/PPTX 转换和真正的 WebGL 绘制需要按应用选择适配器。当前 3D 模块提供稳定的引擎无关接口和可视化回退，不绑定具体 3D 引擎。

## 文档

- [架构设计与现状分析](docs/ARCHITECTURE.md)
- [迁移与扩展指南](docs/MIGRATION.md)
- [JSON 格式](docs/JSON-SCHEMA.md)
- [公共 API](docs/API.md)
- [浏览器兼容](docs/BROWSER-COMPATIBILITY.md)
- [性能策略](docs/PERFORMANCE.md)

