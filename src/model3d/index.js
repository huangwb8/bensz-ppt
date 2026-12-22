import { EventBus, clamp } from '../core/utils.js';

export class Model3DResource extends EventBus {
  constructor(props = {}) { super(); this.id = props.id; this.url = props.url; this.data = props.data ?? null; this.status = props.status ?? 'idle'; this.progress = 0; this.error = null; this.bounds = props.bounds ?? null; this.animations = props.animations ?? []; this.refs = 0; }
  retain() { this.refs += 1; return this; }
  release() { this.refs = Math.max(0, this.refs - 1); return this.refs; }
}

export class Model3DLoader extends EventBus {
  constructor({ fetchImpl = globalThis.fetch, cache = new Map() } = {}) { super(); this.fetchImpl = fetchImpl; this.cache = cache; }
  async load(url, { signal, onProgress } = {}) {
    if (this.cache.has(url)) return this.cache.get(url).retain();
    const resource = new Model3DResource({ id: url, url, status: 'loading' }); this.cache.set(url, resource); this.emit('start', resource);
    try {
      if (typeof this.fetchImpl !== 'function') throw new Error('fetch is unavailable');
      const response = await this.fetchImpl(url, { signal }); if (!response.ok) throw new Error(`3D model request failed (${response.status})`);
      const total = Number(response.headers.get('content-length')) || 0; let data;
      if (response.body?.getReader) { const reader = response.body.getReader(); const chunks = []; let loaded = 0; while (true) { const part = await reader.read(); if (part.done) break; chunks.push(part.value); loaded += part.value.byteLength; resource.progress = total ? loaded / total : 0; onProgress?.(resource.progress); this.emit('progress', resource); } data = new Blob(chunks); }
      else { data = await response.blob(); resource.progress = 1; onProgress?.(1); }
      resource.data = data; resource.status = 'ready'; resource.progress = 1; resource.retain(); this.emit('ready', resource); return resource;
    } catch (error) { resource.status = 'error'; resource.error = error instanceof Error ? error.message : String(error); this.emit('error', resource); throw error; }
  }
  release(url) { const resource = this.cache.get(url); if (!resource) return false; resource.release(); if (resource.refs === 0) this.cache.delete(url); return true; }
  clear() { this.cache.clear(); }
  static supportsWebGL(canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null) { if (!canvas?.getContext) return false; return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl')); }
}

export class Model3DController extends EventBus {
  constructor(element, { loader = new Model3DLoader(), renderer = null } = {}) { super(); this.element = element; this.loader = loader; this.renderer = renderer; this.resource = null; this.state = 'idle'; this.rotation = [...(element.modelTransform?.rotation ?? [0, 0, 0])]; this.zoom = 1; this.pan = [0, 0]; this.animation = new Model3DAnimation(element.animation); }
  async load(options = {}) { if (!this.element.src) { this.state = 'error'; this.emit('error', new Error('3D model source is empty')); return null; } this.state = 'loading'; this.emit('state', this.state); try { this.resource = await this.loader.load(this.element.src, options); this.state = 'ready'; this.emit('state', this.state); this.renderer?.setResource?.(this.resource); return this.resource; } catch (error) { this.state = 'error'; this.emit('error', error); return null; } }
  rotate(dx, dy) { this.rotation[0] += dy; this.rotation[1] += dx; this.renderer?.setTransform?.({ rotation: this.rotation }); this.emit('transform', this.transform()); }
  scale(delta) { this.zoom = clamp(this.zoom * (1 + delta), 0.1, 10); this.renderer?.setTransform?.({ scale: [this.zoom, this.zoom, this.zoom] }); this.emit('transform', this.transform()); }
  panBy(dx, dy) { this.pan[0] += dx; this.pan[1] += dy; this.emit('transform', this.transform()); }
  play() { this.animation.play(); this.emit('animation', this.animation.state()); }
  pause() { this.animation.pause(); this.emit('animation', this.animation.state()); }
  seek(time) { this.animation.seek(time); this.emit('animation', this.animation.state()); }
  transform() { return { rotation: [...this.rotation], zoom: this.zoom, pan: [...this.pan] }; }
  dispose() { if (this.element.src) this.loader.release(this.element.src); this.renderer?.dispose?.(); this.resource = null; }
}

export class Model3DAnimation extends EventBus {
  constructor(props = {}) { super(); this.name = props.name ?? null; this.time = Number(props.time ?? 0); this.duration = Number(props.duration ?? 0); this.loop = props.loop !== false; this.playing = Boolean(props.autoplay); this._frame = null; this._last = 0; }
  play() { if (this.playing) return; this.playing = true; this._last = now(); this._tick(); }
  pause() { this.playing = false; if (this._frame) cancelAnimationFrame(this._frame); this._frame = null; }
  seek(time) { this.time = Math.max(0, Number(time) || 0); this.emit('tick', this.state()); }
  state() { return { name: this.name, time: this.time, duration: this.duration, loop: this.loop, playing: this.playing }; }
  _tick() { if (!this.playing) return; const current = now(); this.time += (current - this._last) / 1000; this._last = current; if (this.duration > 0 && this.time >= this.duration) { if (this.loop) this.time %= this.duration; else { this.time = this.duration; this.pause(); } } this.emit('tick', this.state()); this._frame = frame(() => this._tick()); }
}

export class Model3DInteraction extends EventBus {
  constructor({ element, controller }) { super(); this.element = element; this.controller = controller; this.active = false; this.last = null; }
  attach(node) { if (!node) return () => {}; const down = event => { this.active = true; this.last = event; node.setPointerCapture?.(event.pointerId); }; const move = event => { if (!this.active || !this.last) return; this.controller.rotate(event.clientX - this.last.clientX, event.clientY - this.last.clientY); this.last = event; }; const up = () => { this.active = false; this.last = null; }; const wheel = event => { event.preventDefault(); this.controller.scale(event.deltaY > 0 ? -0.05 : 0.05); }; node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up); node.addEventListener('wheel', wheel, { passive: false }); return () => { node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); node.removeEventListener('wheel', wheel); }; }
}

export class Model3DRenderer extends EventBus {
  constructor(node, { backend = 'auto' } = {}) { super(); this.node = node; this.backend = backend; this.resource = null; }
  setResource(resource) { this.resource = resource; this.node?.classList.add('is-loaded'); this.emit('render', resource); }
  setTransform(transform) { if (this.node) this.node.style.setProperty('--model-transform', JSON.stringify(transform)); }
  dispose() { this.resource = null; this.node?.classList.remove('is-loaded'); }
}

function now() { return globalThis.performance?.now?.() ?? Date.now(); }
function frame(callback) { return typeof requestAnimationFrame === 'function' ? requestAnimationFrame(callback) : setTimeout(callback, 16); }

