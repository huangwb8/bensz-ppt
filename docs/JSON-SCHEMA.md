# JSON 文档格式

顶层文档格式示例。

```json
{
  "schemaVersion": "1.0.0",
  "metadata": { "id": "pres-1", "title": "演示文稿", "createdAt": "...", "updatedAt": "..." },
  "page": { "width": 1280, "height": 720, "orientation": "landscape" },
  "theme": { "id": "theme-default", "colors": { "primary": "#2563eb" }, "fonts": {} },
  "masters": [],
  "layouts": [],
  "slides": [{
    "id": "slide-1",
    "background": { "fill": "#ffffff" },
    "elements": [{
      "id": "text-1", "type": "text", "x": 80, "y": 80, "width": 640, "height": 100,
      "rotation": 0, "opacity": 1, "locked": false,
      "text": "标题", "style": { "fontFamily": "Inter", "fontSize": 42, "color": "#111827" }
    }],
    "animations": [], "transition": { "type": "fade", "duration": 300 },
    "notes": ""
  }],
  "resources": {},
  "compatibility": { "unknownElements": [] }
}
```

元素共有几何属性 `x`、`y`、`width`、`height`、`rotation`、`opacity`、`locked`、`zIndex`、`transformOrigin`、`style` 和 `metadata`。具体元素的附加字段由 `type` 决定。资源字段只保存 `resourceId`，二进制内容由 `ResourceManager` 或应用自己的存储层提供。

