# 原型迁移与扩展指南

## 从静态 HTML 迁移

原型生成的 `.html` 可以通过 `LegacyHtmlImporter` 转换。导入器读取 `.slide` 节点，将标题和段落变成 `TextElement`，图片变成 `ImageElement`，SVG 变成 `SvgElement`，音视频变成 `MediaElement`，其余内容以 `TextElement` 或 `unknown` 元素保留。原型中的相对 URL 以传入的 `baseUrl` 解析。

```js
import { LegacyHtmlImporter } from 'bensz-ppt';

const importer = new LegacyHtmlImporter();
const presentation = await importer.import(await fetch('/legacy/index.html').then(r => r.text()), {
  baseUrl: '/legacy/'
});
```

`PPT.md` 仍可由原有 Python 生成器输出后导入。生成器、共享 CSS 和旧项目媒体文件保持原样，不需要复制到核心库。

## 自定义元素和渲染器

```js
import { Element, rendererRegistry, elementRegistry } from 'bensz-ppt';

class BadgeElement extends Element {
  static type = 'badge';
  constructor(props = {}) { super({ ...props, type: BadgeElement.type }); }
}

elementRegistry.register(BadgeElement.type, BadgeElement);
rendererRegistry.register(BadgeElement.type, (element, context) => {
  const node = document.createElement('div');
  node.textContent = element.text ?? '';
  node.className = 'badge';
  return node;
});
```

插件可以注册 `install(api)` 和 `uninstall(api)`，API 包含元素、渲染器、导入器和导出器注册表。未知元素会保留原始 JSON，插件加载后可再次渲染。

## 文档版本迁移

文档顶层 `schemaVersion` 当前为 `1.0.0`。`Presentation.fromJSON` 先执行迁移，再创建对象。迁移器是纯函数，可在服务端或浏览器执行。保存时始终输出当前 schema，并写入 `compatibility.unknownElements` 统计信息。

## 扩展导出

`SvgExporter` 和 `CanvasExporter` 已提供基础输出。PDF、PPTX 和图片精排可以通过 `ExporterRegistry.register('pdf', exporter)` 添加，不要求模型层依赖转换库。

