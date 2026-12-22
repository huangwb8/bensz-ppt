# 浏览器兼容说明

核心库使用 ES2022 类、模块、`structuredClone` 的可选回退、`fetch`、`AbortController`、`ResizeObserver` 和 `requestAnimationFrame`。Chrome、Edge、Safari 和 Firefox 的当前两个主版本均支持这些能力。示例编辑器在脚本加载前检查模块支持，旧浏览器会得到可理解的提示。

WebGL 检测通过 `canvas.getContext('webgl2')` 或 `webgl` 完成。没有 WebGL 时，3D 元素仍可显示海报帧或加载失败状态。WebGPU 不作为必需能力，`Model3DRenderer` 暴露后端工厂以便未来接入。

Safari 对视频自动播放、跨域图片和 `OffscreenCanvas` 有额外限制。资源应使用正确的 CORS 响应，视频默认 `playsInline` 和 `preload=metadata`。Firefox 的 Canvas 导出受跨域图片污染规则约束，应用应使用同源或带 CORS 的资源。

