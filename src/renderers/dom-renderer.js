import { EventBus, clamp } from '../core/utils.js';

export class Renderer extends EventBus {
  constructor(container, options = {}) { super(); this.container = container; this.options = options; }
  render() { throw new Error('Renderer.render must be implemented'); }
  dispose() { this.container?.replaceChildren(); }
}

export class DOMRenderer extends Renderer {
  constructor(container, options = {}) {
    super(container, options);
    if (!container || typeof container.replaceChildren !== 'function') throw new TypeError('DOMRenderer requires a DOM container');
    this.presentation = null;
    this.slideId = null;
    this.elementNodes = new Map();
    this.dirty = new Set();
    this.frame = null;
    this._unsubscribe = null;
  }

  render(presentation, slideId = presentation.activeSlideId) {
    this.presentation = presentation;
    this.slideId = slideId;
    const slide = presentation.getSlide(slideId);
    if (!slide) throw new Error(`Slide not found: ${slideId}`);
    this.container.replaceChildren();
    this.container.className = `${this.container.className} ppt-canvas`.trim();
    this.container.style.setProperty('--page-width', `${presentation.page.width}px`);
    this.container.style.setProperty('--page-height', `${presentation.page.height}px`);
    this.container.style.background = fillToCss(slide.background?.fill ?? presentation.theme.colors.background);
    this.elementNodes.clear();
    for (const element of [...slide.elements].sort((a, b) => a.zIndex - b.zIndex)) this._mountElement(element);
    this._subscribe();
    this.emit('render', { slide, count: slide.elements.length });
    return this.container;
  }

  _subscribe() {
    this._unsubscribe?.();
    if (!this.presentation) return;
    const offChange = this.presentation.on('change', payload => {
      if (payload.slide?.id !== this.slideId) return;
      if (payload.element) this.markDirty(payload.element.id);
      else this.render(this.presentation, this.slideId);
    });
    const offActive = this.presentation.on('active-slide', slide => this.render(this.presentation, slide.id));
    this._unsubscribe = () => { offChange(); offActive(); };
  }

  _mountElement(element) {
    let node;
    try { node = createElementNode(element, this.options); }
    catch (error) { node = createErrorNode(error); this.emit('error', { element, error }); }
    node.dataset.elementId = element.id;
    node.classList.add('ppt-element');
    applyGeometry(node, element);
    this.container.appendChild(node);
    this.elementNodes.set(element.id, node);
    return node;
  }

  markDirty(id) {
    this.dirty.add(id);
    if (this.frame !== null) return;
    this.frame = requestFrame(() => {
      this.frame = null;
      for (const elementId of this.dirty) this.updateElement(elementId);
      this.dirty.clear();
    });
  }

  updateElement(id) {
    const element = this.presentation?.getSlide(this.slideId)?.getElement(id);
    const oldNode = this.elementNodes.get(id);
    if (!element) { oldNode?.remove(); this.elementNodes.delete(id); return; }
    if (!oldNode || oldNode.dataset.elementType !== element.type) {
      oldNode?.remove(); return this._mountElement(element);
    }
    applyGeometry(oldNode, element);
    updateElementContent(oldNode, element, this.options);
  }

  renderThumbnail(slide, { width = 220 } = {}) {
    const node = document.createElement('div');
    node.className = 'ppt-thumbnail';
    node.style.aspectRatio = `${this.presentation.page.width} / ${this.presentation.page.height}`;
    node.style.width = `${width}px`;
    node.style.background = fillToCss(slide.background?.fill ?? '#fff');
    const scale = width / this.presentation.page.width;
    for (const element of slide.elements) {
      const child = createElementNode(element, this.options);
      applyGeometry(child, element, scale);
      node.appendChild(child);
    }
    return node;
  }

  dispose() { this._unsubscribe?.(); this._unsubscribe = null; if (this.frame !== null) cancelFrame(this.frame); super.dispose(); this.elementNodes.clear(); }
}

function createElementNode(element, options = {}) {
  const node = document.createElement(element.type === 'text' ? 'div' : 'div');
  node.dataset.elementType = element.type;
  node.setAttribute('aria-label', element.metadata?.ariaLabel ?? element.type);
  node.style.pointerEvents = element.locked ? 'none' : 'auto';
  node.style.opacity = String(element.opacity);
  node.style.visibility = element.visible ? 'visible' : 'hidden';
  node.style.transformOrigin = element.transformOrigin;
  node.classList.add(`ppt-element--${element.type}`);
  if (element.type === 'text') renderText(node, element);
  else if (element.type === 'shape') renderShape(node, element);
  else if (element.type === 'image') renderImage(node, element, options);
  else if (element.type === 'svg') renderSvg(node, element);
  else if (element.type === 'table') renderTable(node, element);
  else if (element.type === 'chart') renderChart(node, element);
  else if (element.type === 'media') renderMedia(node, element);
  else if (element.type === 'group') renderGroup(node, element, options);
  else if (element.type === 'model3d') renderModel3D(node, element);
  else renderUnknown(node, element);
  return node;
}

function updateElementContent(node, element, options) {
  const replacement = createElementNode(element, options);
  for (const attribute of [...node.attributes]) if (attribute.name !== 'data-element-id') node.removeAttribute(attribute.name);
  node.className = replacement.className;
  node.replaceChildren(...replacement.childNodes);
  for (const [key, value] of Object.entries(replacement.style)) node.style[key] = value;
  node.dataset.elementType = element.type;
}

function applyGeometry(node, element, scale = 1) {
  node.style.position = 'absolute';
  node.style.left = `${element.x * scale}px`;
  node.style.top = `${element.y * scale}px`;
  node.style.width = `${element.width * scale}px`;
  node.style.height = `${element.height * scale}px`;
  node.style.transform = `rotate(${element.rotation}deg)`;
  node.style.zIndex = String(element.zIndex);
}

function renderText(node, element) {
  const style = element.style;
  Object.assign(node.style, { display: 'flex', flexDirection: 'column', justifyContent: verticalAlign(style.verticalAlign), whiteSpace: 'pre-wrap', overflow: 'hidden', fontFamily: style.fontFamily, fontSize: `${style.fontSize}px`, fontWeight: String(style.fontWeight), fontStyle: style.fontStyle, color: style.color, textAlign: style.textAlign, lineHeight: String(style.lineHeight), letterSpacing: `${style.letterSpacing}px`, textDecoration: style.textDecoration, padding: `${style.padding ?? 0}px` });
  if (element.hyperlink) {
    const link = document.createElement('a'); link.href = element.hyperlink; link.target = '_blank'; link.rel = 'noopener'; link.textContent = element.text; node.appendChild(link);
  } else node.textContent = element.text;
}

function renderShape(node, element) {
  node.style.background = fillToCss(element.fill);
  node.style.border = `${element.stroke?.width ?? 0}px ${element.stroke?.dash?.length ? 'dashed' : 'solid'} ${element.stroke?.color ?? 'transparent'}`;
  node.style.borderRadius = `${element.radius ?? 0}px`;
  if (element.shape === 'line' || element.shape === 'connector') {
    node.style.height = `${Math.max(1, element.stroke?.width ?? 1)}px`;
    node.style.top = `${element.y + element.height / 2}px`;
    node.style.transform += ` rotate(${Math.atan2(element.height, element.width) * 180 / Math.PI}deg)`;
    node.style.transformOrigin = 'left center';
  }
}

function renderImage(node, element, options) {
  node.style.overflow = 'hidden'; node.style.borderRadius = `${element.cornerRadius}px`;
  const image = document.createElement('img'); image.alt = element.alt; image.draggable = false; image.src = element.src ?? options.resourceResolver?.(element.resourceId) ?? ''; image.style.width = '100%'; image.style.height = '100%'; image.style.objectFit = element.fit; node.appendChild(image);
}

function renderSvg(node, element) { node.style.overflow = 'hidden'; node.innerHTML = element.svg || '<svg viewBox="0 0 100 100" aria-hidden="true"></svg>'; const svg = node.querySelector('svg'); if (svg) { svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%'); } }

function renderTable(node, element) {
  const table = document.createElement('table'); table.style.width = '100%'; table.style.height = '100%'; table.style.borderCollapse = 'collapse';
  element.cells.forEach((row, rowIndex) => { const tr = table.insertRow(); row.forEach(cell => { const td = tr.insertCell(); td.textContent = cell?.text ?? ''; td.style.border = `${element.border.width}px solid ${element.border.color}`; td.style.padding = `${element.cellStyle.padding}px`; td.style.fontSize = `${element.cellStyle.fontSize}px`; td.style.color = element.cellStyle.color; td.style.background = cell?.background ?? (rowIndex < element.headerRows ? '#e2e8f0' : 'transparent'); }); });
  node.appendChild(table);
}

function renderChart(node, element) {
  node.style.overflow = 'hidden';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 400 240'); svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%');
  const max = Math.max(1, ...element.series.flatMap(series => series.data ?? []));
  const labels = element.labels.length ? element.labels : element.series[0]?.data?.map((_, index) => String(index + 1)) ?? [];
  const series = element.series.length ? element.series : [{ name: '', data: [1, 2, 3] }];
  const colors = ['#2563eb', '#16a34a', '#f97316', '#9333ea'];
  if (element.title) { const title = document.createElementNS(svg.namespaceURI, 'text'); title.textContent = element.title; title.setAttribute('x', '200'); title.setAttribute('y', '20'); title.setAttribute('text-anchor', 'middle'); title.setAttribute('font-size', '16'); svg.appendChild(title); }
  if (element.chartType === 'line') {
    series.forEach((item, seriesIndex) => { const points = (item.data ?? []).map((value, index) => `${40 + index * (320 / Math.max(1, labels.length - 1))},${210 - (value / max) * 170}`).join(' '); const path = document.createElementNS(svg.namespaceURI, 'polyline'); path.setAttribute('points', points); path.setAttribute('fill', 'none'); path.setAttribute('stroke', colors[seriesIndex % colors.length]); path.setAttribute('stroke-width', '3'); svg.appendChild(path); });
  } else {
    const groupWidth = 320 / Math.max(1, labels.length); const barWidth = groupWidth / series.length * 0.7;
    series.forEach((item, seriesIndex) => (item.data ?? []).forEach((value, index) => { const rect = document.createElementNS(svg.namespaceURI, 'rect'); rect.setAttribute('x', String(40 + index * groupWidth + seriesIndex * barWidth)); rect.setAttribute('y', String(210 - (value / max) * 170)); rect.setAttribute('width', String(barWidth)); rect.setAttribute('height', String((value / max) * 170)); rect.setAttribute('fill', colors[seriesIndex % colors.length]); svg.appendChild(rect); }));
  }
  node.appendChild(svg);
}

function renderMedia(node, element) { node.style.overflow = 'hidden'; const media = document.createElement(element.mediaType === 'audio' ? 'audio' : 'video'); media.src = element.src ?? ''; media.controls = element.controls; media.autoplay = element.autoplay; media.loop = element.loop; media.muted = element.muted; media.playsInline = true; if (element.poster) media.poster = element.poster; media.style.width = '100%'; media.style.height = '100%'; media.style.objectFit = 'contain'; node.appendChild(media); }
function renderGroup(node, element, options) { node.style.overflow = 'visible'; element.children.forEach(child => { const childNode = createElementNode(child, options); childNode.style.left = `${child.x - element.x}px`; childNode.style.top = `${child.y - element.y}px`; node.appendChild(childNode); }); }
function renderModel3D(node, element) { node.classList.add('ppt-model3d-placeholder'); node.textContent = element.poster ? '' : '3D model'; if (element.poster) { const img = document.createElement('img'); img.src = element.poster; img.alt = '3D model preview'; img.style.width = '100%'; img.style.height = '100%'; img.style.objectFit = 'contain'; node.appendChild(img); } }
function renderUnknown(node, element) { node.textContent = element.raw?.text ?? `Unsupported element: ${element.type}`; node.style.padding = '8px'; node.style.border = '1px dashed #f59e0b'; }
function createErrorNode(error) { const node = document.createElement('div'); node.textContent = `Render error: ${error.message ?? error}`; node.style.color = '#b91c1c'; node.style.background = '#fee2e2'; return node; }
function fillToCss(fill) { if (typeof fill === 'string') return fill; if (fill?.gradient) return fill.gradient; if (fill?.color) return fill.opacity === undefined ? fill.color : `${fill.color}`; return '#ffffff'; }
function verticalAlign(value) { return value === 'middle' ? 'center' : value === 'bottom' ? 'flex-end' : 'flex-start'; }
function requestFrame(callback) { return typeof requestAnimationFrame === 'function' ? requestAnimationFrame(callback) : setTimeout(callback, 0); }
function cancelFrame(id) { if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id); else clearTimeout(id); }

