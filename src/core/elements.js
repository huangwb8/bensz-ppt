import { EventBus, assertFiniteNumber, clamp, createId, deepClone, normalizeColor } from './utils.js';

export const elementRegistry = new Map();

const defaultGeometry = {
  x: 0, y: 0, width: 320, height: 180, rotation: 0, opacity: 1,
  locked: false, visible: true, zIndex: 0, transformOrigin: 'center center'
};

export class Element extends EventBus {
  static type = 'element';

  constructor(props = {}) {
    super();
    this.id = props.id ?? createId('element');
    this.type = props.type ?? this.constructor.type;
    this.x = assertFiniteNumber(props.x, defaultGeometry.x);
    this.y = assertFiniteNumber(props.y, defaultGeometry.y);
    this.width = Math.max(0, assertFiniteNumber(props.width, defaultGeometry.width));
    this.height = Math.max(0, assertFiniteNumber(props.height, defaultGeometry.height));
    this.rotation = assertFiniteNumber(props.rotation, defaultGeometry.rotation);
    this.opacity = clamp(assertFiniteNumber(props.opacity, defaultGeometry.opacity), 0, 1);
    this.locked = Boolean(props.locked);
    this.visible = props.visible !== false;
    this.zIndex = assertFiniteNumber(props.zIndex, defaultGeometry.zIndex);
    this.transformOrigin = props.transformOrigin ?? defaultGeometry.transformOrigin;
    this.style = deepClone(props.style ?? {});
    this.metadata = deepClone(props.metadata ?? {});
  }

  setGeometry(patch = {}) {
    if (this.locked) return false;
    for (const key of ['x', 'y', 'width', 'height', 'rotation']) {
      if (patch[key] !== undefined) this[key] = assertFiniteNumber(patch[key], this[key]);
    }
    if (patch.width !== undefined) this.width = Math.max(0, this.width);
    if (patch.height !== undefined) this.height = Math.max(0, this.height);
    if (patch.opacity !== undefined) this.opacity = clamp(assertFiniteNumber(patch.opacity, this.opacity), 0, 1);
    if (patch.transformOrigin !== undefined) this.transformOrigin = String(patch.transformOrigin);
    this.emit('change', { element: this, patch });
    return true;
  }

  setStyle(patch = {}) {
    if (this.locked) return false;
    Object.assign(this.style, deepClone(patch));
    this.emit('change', { element: this, patch: { style: patch } });
    return true;
  }

  clone() { return Element.fromJSON(this.toJSON(), { newId: true }); }

  toJSON() {
    return {
      id: this.id, type: this.type, x: this.x, y: this.y, width: this.width,
      height: this.height, rotation: this.rotation, opacity: this.opacity,
      locked: this.locked, visible: this.visible, zIndex: this.zIndex,
      transformOrigin: this.transformOrigin, style: deepClone(this.style),
      metadata: deepClone(this.metadata)
    };
  }

  static fromJSON(data, options = {}) {
    const Ctor = elementRegistry.get(data?.type) ?? UnknownElement;
    const props = deepClone(data ?? {});
    if (options.newId) delete props.id;
    return new Ctor(props);
  }
}

export class TextElement extends Element {
  static type = 'text';

  constructor(props = {}) {
    super({ ...props, type: TextElement.type });
    this.text = String(props.text ?? '');
    this.runs = deepClone(props.runs ?? []);
    this.paragraphs = deepClone(props.paragraphs ?? []);
    this.hyperlink = props.hyperlink ?? null;
    this.style = {
      fontFamily: 'Inter, system-ui, sans-serif', fontSize: 28, fontWeight: 400,
      fontStyle: 'normal', color: '#111827', textAlign: 'left', verticalAlign: 'top',
      lineHeight: 1.25, letterSpacing: 0, textDecoration: 'none',
      ...this.style
    };
  }

  setText(text) {
    if (this.locked) return false;
    this.text = String(text ?? '');
    this.emit('change', { element: this, patch: { text: this.text } });
    return true;
  }

  toJSON() { return { ...super.toJSON(), text: this.text, runs: deepClone(this.runs), paragraphs: deepClone(this.paragraphs), hyperlink: this.hyperlink }; }
}

export class ShapeElement extends Element {
  static type = 'shape';

  constructor(props = {}) {
    super({ ...props, type: ShapeElement.type });
    this.shape = props.shape ?? 'rect';
    this.fill = deepClone(props.fill ?? { color: '#e2e8f0', opacity: 1 });
    this.stroke = deepClone(props.stroke ?? { color: '#64748b', width: 1, opacity: 1, dash: [] });
    this.radius = assertFiniteNumber(props.radius, this.shape === 'roundRect' ? 16 : 0);
    this.points = deepClone(props.points ?? []);
    this.startArrow = props.startArrow ?? null;
    this.endArrow = props.endArrow ?? null;
  }

  toJSON() { return { ...super.toJSON(), shape: this.shape, fill: deepClone(this.fill), stroke: deepClone(this.stroke), radius: this.radius, points: deepClone(this.points), startArrow: this.startArrow, endArrow: this.endArrow }; }
}

export class ImageElement extends Element {
  static type = 'image';

  constructor(props = {}) {
    super({ ...props, type: ImageElement.type });
    this.resourceId = props.resourceId ?? null;
    this.src = props.src ?? null;
    this.alt = props.alt ?? '';
    this.crop = deepClone(props.crop ?? { left: 0, top: 0, right: 0, bottom: 0 });
    this.fit = props.fit ?? 'contain';
    this.cornerRadius = assertFiniteNumber(props.cornerRadius, 0);
  }

  toJSON() { return { ...super.toJSON(), resourceId: this.resourceId, src: this.src, alt: this.alt, crop: deepClone(this.crop), fit: this.fit, cornerRadius: this.cornerRadius }; }
}

export class SvgElement extends Element {
  static type = 'svg';

  constructor(props = {}) {
    super({ ...props, type: SvgElement.type });
    this.svg = String(props.svg ?? '');
    this.resourceId = props.resourceId ?? null;
    this.preserveAspectRatio = props.preserveAspectRatio ?? 'xMidYMid meet';
  }

  toJSON() { return { ...super.toJSON(), svg: this.svg, resourceId: this.resourceId, preserveAspectRatio: this.preserveAspectRatio }; }
}

export class TableElement extends Element {
  static type = 'table';

  constructor(props = {}) {
    super({ ...props, type: TableElement.type });
    this.rows = Math.max(1, Number.parseInt(props.rows ?? 2, 10));
    this.columns = Math.max(1, Number.parseInt(props.columns ?? 2, 10));
    this.cells = deepClone(props.cells ?? Array.from({ length: this.rows }, () => Array.from({ length: this.columns }, () => ({ text: '' }))));
    this.headerRows = Math.max(0, Number.parseInt(props.headerRows ?? 0, 10));
    this.border = deepClone(props.border ?? { color: '#cbd5e1', width: 1 });
    this.cellStyle = deepClone(props.cellStyle ?? { padding: 8, fontSize: 16, color: '#0f172a' });
  }

  setCell(row, column, value) {
    if (this.locked || !this.cells[row]?.[column]) return false;
    this.cells[row][column] = typeof value === 'string' ? { text: value } : deepClone(value);
    this.emit('change', { element: this, patch: { row, column } });
    return true;
  }

  toJSON() { return { ...super.toJSON(), rows: this.rows, columns: this.columns, cells: deepClone(this.cells), headerRows: this.headerRows, border: deepClone(this.border), cellStyle: deepClone(this.cellStyle) }; }
}

export class ChartElement extends Element {
  static type = 'chart';

  constructor(props = {}) {
    super({ ...props, type: ChartElement.type });
    this.chartType = props.chartType ?? 'bar';
    this.title = props.title ?? '';
    this.labels = deepClone(props.labels ?? []);
    this.series = deepClone(props.series ?? []);
    this.options = deepClone(props.options ?? {});
  }

  toJSON() { return { ...super.toJSON(), chartType: this.chartType, title: this.title, labels: deepClone(this.labels), series: deepClone(this.series), options: deepClone(this.options) }; }
}

export class MediaElement extends Element {
  static type = 'media';

  constructor(props = {}) {
    super({ ...props, type: MediaElement.type });
    this.mediaType = props.mediaType ?? 'video';
    this.resourceId = props.resourceId ?? null;
    this.src = props.src ?? null;
    this.poster = props.poster ?? null;
    this.controls = props.controls !== false;
    this.autoplay = Boolean(props.autoplay);
    this.loop = Boolean(props.loop);
    this.muted = Boolean(props.muted);
  }

  toJSON() { return { ...super.toJSON(), mediaType: this.mediaType, resourceId: this.resourceId, src: this.src, poster: this.poster, controls: this.controls, autoplay: this.autoplay, loop: this.loop, muted: this.muted }; }
}

export class GroupElement extends Element {
  static type = 'group';

  constructor(props = {}) {
    super({ ...props, type: GroupElement.type });
    this.children = (props.children ?? []).map(child => child instanceof Element ? child : Element.fromJSON(child));
  }

  addChild(element) { this.children.push(element); this.emit('change', { element: this, patch: { children: this.children } }); return element; }
  removeChild(id) { const index = this.children.findIndex(child => child.id === id); if (index < 0) return null; const [removed] = this.children.splice(index, 1); this.emit('change', { element: this, patch: { children: this.children } }); return removed; }
  toJSON() { return { ...super.toJSON(), children: this.children.map(child => child.toJSON()) }; }
}

export class Model3DElement extends Element {
  static type = 'model3d';

  constructor(props = {}) {
    super({ ...props, type: Model3DElement.type });
    this.resourceId = props.resourceId ?? null;
    this.src = props.src ?? null;
    this.poster = props.poster ?? null;
    this.anchor = deepClone(props.anchor ?? { x: 0.5, y: 0.5, z: 0.5 });
    this.modelTransform = deepClone(props.modelTransform ?? { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
    this.camera = deepClone(props.camera ?? { position: [0, 0, 4], target: [0, 0, 0], fov: 45 });
    this.lighting = deepClone(props.lighting ?? { ambient: 0.8, directional: 0.6 });
    this.background = props.background ?? 'transparent';
    this.animation = deepClone(props.animation ?? { name: null, autoplay: false, loop: true, time: 0 });
    this.fallback = props.fallback ?? 'poster';
  }

  toJSON() { return { ...super.toJSON(), resourceId: this.resourceId, src: this.src, poster: this.poster, anchor: deepClone(this.anchor), modelTransform: deepClone(this.modelTransform), camera: deepClone(this.camera), lighting: deepClone(this.lighting), background: this.background, animation: deepClone(this.animation), fallback: this.fallback }; }
}

export class UnknownElement extends Element {
  static type = 'unknown';

  constructor(props = {}) {
    super({ ...props, type: props.type ?? 'unknown' });
    this.raw = deepClone(props.raw ?? props);
  }

  toJSON() { return { ...deepClone(this.raw), ...super.toJSON(), type: this.type }; }
}

for (const Ctor of [Element, TextElement, ShapeElement, ImageElement, SvgElement, TableElement, ChartElement, MediaElement, GroupElement, Model3DElement]) {
  elementRegistry.set(Ctor.type, Ctor);
}

export function registerElementType(type, Ctor) {
  if (!type || typeof Ctor !== 'function') throw new TypeError('type and constructor are required');
  elementRegistry.set(type, Ctor);
}

