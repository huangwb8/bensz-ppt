# 公共 API

```js
import {
  Presentation, Slide, TextElement, ShapeElement,
  DOMRenderer, CommandManager, InteractionManager,
  JSONImporter, JSONExporter, Model3DLoader
} from 'bensz-ppt';

const presentation = new Presentation({ metadata: { title: '示例' } });
const slide = presentation.addSlide(new Slide());
slide.addElement(new TextElement({ text: '你好', x: 80, y: 80, width: 400, height: 80 }));
slide.addElement(new ShapeElement({ shape: 'roundRect', x: 80, y: 180, width: 240, height: 100 }));

const commands = new CommandManager(presentation);
commands.execute({
  label: '移动元素',
  do: () => element.setGeometry({ x: 120 }),
  undo: () => element.setGeometry({ x: 80 })
});

const renderer = new DOMRenderer(document.querySelector('#canvas'));
renderer.render(presentation, presentation.activeSlideId);
```

所有模型类均支持 `toJSON()` 和对应的 `fromJSON()`。`Presentation.load(json)` 会执行 schema 迁移并保留未知元素。`CommandManager.undo()` 和 `redo()` 为同步 API，资源和 3D 加载为异步 API。

