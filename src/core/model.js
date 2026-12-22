import { Element } from './elements.js';
import { EventBus, createId, deepClone, nowIso } from './utils.js';

export const CURRENT_SCHEMA_VERSION = '1.0.0';

export class Theme {
  constructor(props = {}) {
    this.id = props.id ?? createId('theme');
    this.name = props.name ?? 'Default';
    this.colors = { primary: '#2563eb', secondary: '#0f172a', background: '#ffffff', text: '#111827', ...deepClone(props.colors ?? {}) };
    this.fonts = { heading: 'Inter, system-ui, sans-serif', body: 'Inter, system-ui, sans-serif', ...deepClone(props.fonts ?? {}) };
    this.effects = deepClone(props.effects ?? {});
  }
  toJSON() { return { id: this.id, name: this.name, colors: deepClone(this.colors), fonts: deepClone(this.fonts), effects: deepClone(this.effects) }; }
  static fromJSON(data = {}) { return new Theme(data); }
}

export class Layout {
  constructor(props = {}) {
    this.id = props.id ?? createId('layout');
    this.name = props.name ?? 'Blank';
    this.placeholders = deepClone(props.placeholders ?? []);
    this.background = deepClone(props.background ?? {});
  }
  toJSON() { return { id: this.id, name: this.name, placeholders: deepClone(this.placeholders), background: deepClone(this.background) }; }
  static fromJSON(data = {}) { return new Layout(data); }
}

export class SlideMaster {
  constructor(props = {}) {
    this.id = props.id ?? createId('master');
    this.name = props.name ?? 'Default master';
    this.themeId = props.themeId ?? null;
    this.elements = (props.elements ?? []).map(element => element instanceof Element ? element : Element.fromJSON(element));
    this.background = deepClone(props.background ?? { fill: '#ffffff' });
  }
  toJSON() { return { id: this.id, name: this.name, themeId: this.themeId, elements: this.elements.map(element => element.toJSON()), background: deepClone(this.background) }; }
  static fromJSON(data = {}) { return new SlideMaster(data); }
}

export class Animation {
  constructor(props = {}) {
    this.id = props.id ?? createId('animation');
    this.targetId = props.targetId ?? null;
    this.kind = props.kind ?? 'fade';
    this.duration = Math.max(0, Number(props.duration ?? 400));
    this.delay = Math.max(0, Number(props.delay ?? 0));
    this.easing = props.easing ?? 'ease-out';
    this.from = deepClone(props.from ?? {});
    this.to = deepClone(props.to ?? {});
    this.trigger = props.trigger ?? 'onEnter';
    this.order = Number(props.order ?? 0);
  }
  toJSON() { return { id: this.id, targetId: this.targetId, kind: this.kind, duration: this.duration, delay: this.delay, easing: this.easing, from: deepClone(this.from), to: deepClone(this.to), trigger: this.trigger, order: this.order }; }
  static fromJSON(data = {}) { return new Animation(data); }
}

export class Transition {
  constructor(props = {}) {
    this.type = props.type ?? 'none';
    this.duration = Math.max(0, Number(props.duration ?? 300));
    this.easing = props.easing ?? 'ease-in-out';
    this.advance = props.advance ?? 'manual';
    this.delay = Math.max(0, Number(props.delay ?? 0));
  }
  toJSON() { return { type: this.type, duration: this.duration, easing: this.easing, advance: this.advance, delay: this.delay }; }
  static fromJSON(data = {}) { return new Transition(data); }
}

export class Slide extends EventBus {
  constructor(props = {}) {
    super();
    this.id = props.id ?? createId('slide');
    this.name = props.name ?? '';
    this.layoutId = props.layoutId ?? null;
    this.masterId = props.masterId ?? null;
    this.background = deepClone(props.background ?? { fill: '#ffffff' });
    this.elements = (props.elements ?? []).map(element => element instanceof Element ? element : Element.fromJSON(element));
    this.animations = (props.animations ?? []).map(animation => animation instanceof Animation ? animation : Animation.fromJSON(animation));
    this.transition = props.transition instanceof Transition ? props.transition : Transition.fromJSON(props.transition ?? {});
    this.notes = String(props.notes ?? '');
    this.hidden = Boolean(props.hidden);
    this._subscribeElements();
  }

  _subscribeElements() {
    for (const element of this.elements) element.on('change', payload => this.emit('change', payload));
  }

  addElement(element) {
    const value = element instanceof Element ? element : Element.fromJSON(element);
    this.elements.push(value);
    value.on('change', payload => this.emit('change', payload));
    this.emit('change', { slide: this, type: 'add-element', element: value });
    return value;
  }

  removeElement(id) {
    const index = this.elements.findIndex(element => element.id === id);
    if (index < 0) return null;
    const [removed] = this.elements.splice(index, 1);
    this.animations = this.animations.filter(animation => animation.targetId !== id);
    this.emit('change', { slide: this, type: 'remove-element', element: removed });
    return removed;
  }

  getElement(id) { return this.elements.find(element => element.id === id) ?? null; }

  reorderElement(id, toIndex) {
    const fromIndex = this.elements.findIndex(element => element.id === id);
    if (fromIndex < 0) return false;
    const target = Math.max(0, Math.min(this.elements.length - 1, Number(toIndex)));
    const [element] = this.elements.splice(fromIndex, 1);
    this.elements.splice(target, 0, element);
    this.emit('change', { slide: this, type: 'reorder-element', element, fromIndex, toIndex: target });
    return true;
  }

  duplicateElement(id) { const element = this.getElement(id); return element ? this.addElement(element.clone()) : null; }

  toJSON() {
    return {
      id: this.id, name: this.name, layoutId: this.layoutId, masterId: this.masterId,
      background: deepClone(this.background), elements: this.elements.map(element => element.toJSON()),
      animations: this.animations.map(animation => animation.toJSON()), transition: this.transition.toJSON(),
      notes: this.notes, hidden: this.hidden
    };
  }

  static fromJSON(data = {}) { return new Slide(data); }
}

export class Presentation extends EventBus {
  constructor(props = {}) {
    super();
    this.schemaVersion = props.schemaVersion ?? CURRENT_SCHEMA_VERSION;
    this.metadata = {
      id: props.metadata?.id ?? createId('presentation'),
      title: props.metadata?.title ?? 'Untitled presentation',
      createdAt: props.metadata?.createdAt ?? nowIso(),
      updatedAt: props.metadata?.updatedAt ?? nowIso(),
      author: props.metadata?.author ?? ''
    };
    this.page = { width: 1280, height: 720, orientation: 'landscape', ...deepClone(props.page ?? {}) };
    this.theme = props.theme instanceof Theme ? props.theme : Theme.fromJSON(props.theme ?? {});
    this.masters = (props.masters ?? []).map(master => master instanceof SlideMaster ? master : SlideMaster.fromJSON(master));
    this.layouts = (props.layouts ?? []).map(layout => layout instanceof Layout ? layout : Layout.fromJSON(layout));
    this.slides = (props.slides ?? []).map(slide => slide instanceof Slide ? slide : Slide.fromJSON(slide));
    this.resources = deepClone(props.resources ?? {});
    this.compatibility = deepClone(props.compatibility ?? { unknownElements: [] });
    this.activeSlideId = props.activeSlideId ?? this.slides[0]?.id ?? null;
    for (const slide of this.slides) slide.on('change', payload => this._touch({ slide, ...payload }));
  }

  _touch(payload) {
    this.metadata.updatedAt = nowIso();
    this.emit('change', payload);
  }

  addSlide(slide = new Slide(), index = this.slides.length) {
    const value = slide instanceof Slide ? slide : Slide.fromJSON(slide);
    const target = Math.max(0, Math.min(this.slides.length, Number(index)));
    this.slides.splice(target, 0, value);
    value.on('change', payload => this._touch({ slide: value, ...payload }));
    if (!this.activeSlideId) this.activeSlideId = value.id;
    this._touch({ type: 'add-slide', slide: value });
    return value;
  }

  removeSlide(id) {
    if (this.slides.length <= 1) return null;
    const index = this.slides.findIndex(slide => slide.id === id);
    if (index < 0) return null;
    const [removed] = this.slides.splice(index, 1);
    if (this.activeSlideId === id) this.activeSlideId = this.slides[Math.max(0, index - 1)].id;
    this._touch({ type: 'remove-slide', slide: removed });
    return removed;
  }

  duplicateSlide(id, index) {
    const slide = this.getSlide(id);
    return slide ? this.addSlide(Slide.fromJSON({ ...slide.toJSON(), id: undefined }), index ?? this.slides.indexOf(slide) + 1) : null;
  }

  moveSlide(id, toIndex) {
    const fromIndex = this.slides.findIndex(slide => slide.id === id);
    if (fromIndex < 0) return false;
    const target = Math.max(0, Math.min(this.slides.length - 1, Number(toIndex)));
    const [slide] = this.slides.splice(fromIndex, 1);
    this.slides.splice(target, 0, slide);
    this._touch({ type: 'move-slide', slide, fromIndex, toIndex: target });
    return true;
  }

  getSlide(id = this.activeSlideId) { return this.slides.find(slide => slide.id === id) ?? null; }
  setActiveSlide(id) { if (!this.getSlide(id)) return false; this.activeSlideId = id; this.emit('active-slide', this.getSlide(id)); return true; }
  setPage(patch = {}) { Object.assign(this.page, patch); this._touch({ type: 'page', patch }); }

  toJSON() {
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION, metadata: deepClone(this.metadata), page: deepClone(this.page),
      theme: this.theme.toJSON(), masters: this.masters.map(master => master.toJSON()), layouts: this.layouts.map(layout => layout.toJSON()),
      slides: this.slides.map(slide => slide.toJSON()), resources: deepClone(this.resources), compatibility: deepClone(this.compatibility)
    };
  }

  static fromJSON(data = {}) {
    const migrated = migrateDocument(data);
    return new Presentation(migrated);
  }

  static createDefault() {
    const presentation = new Presentation({ metadata: { title: 'Untitled presentation' } });
    presentation.addSlide(new Slide({ name: 'Title slide' }));
    return presentation;
  }
}

export function migrateDocument(input = {}) {
  const data = deepClone(input);
  if (!data || typeof data !== 'object') throw new TypeError('Presentation JSON must be an object');
  if (!data.schemaVersion) data.schemaVersion = CURRENT_SCHEMA_VERSION;
  if (!data.page) data.page = { width: 1280, height: 720, orientation: 'landscape' };
  if (!Array.isArray(data.slides)) data.slides = [];
  if (!data.compatibility) data.compatibility = { unknownElements: [] };
  return data;
}

