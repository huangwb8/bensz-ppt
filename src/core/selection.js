import { EventBus } from './utils.js';

export class SelectionManager extends EventBus {
  constructor({ presentation = null } = {}) {
    super();
    this.presentation = presentation;
    this.selectedIds = new Set();
    this.anchorId = null;
    this.bounds = null;
  }

  get selectedElements() {
    const slide = this.presentation?.getSlide();
    return slide ? slide.elements.filter(element => this.selectedIds.has(element.id)) : [];
  }

  clear() { if (!this.selectedIds.size) return; this.selectedIds.clear(); this.anchorId = null; this.emit('change', this.state()); }

  select(id, { additive = false, toggle = false } = {}) {
    const slide = this.presentation?.getSlide();
    const element = slide?.getElement(id);
    if (!element || element.locked) return false;
    if (!additive && !toggle) this.selectedIds.clear();
    if (toggle && this.selectedIds.has(id)) this.selectedIds.delete(id);
    else this.selectedIds.add(id);
    this.anchorId = id;
    this.emit('change', this.state());
    return true;
  }

  selectMany(ids, options = {}) {
    if (!options.additive) this.selectedIds.clear();
    for (const id of ids) this.select(id, { additive: true });
    this.emit('change', this.state());
  }

  selectRect(rect, { additive = false } = {}) {
    const slide = this.presentation?.getSlide();
    if (!slide) return [];
    const ids = slide.elements.filter(element => !element.locked && intersects(rect, element)).map(element => element.id);
    this.selectMany(ids, { additive });
    return ids;
  }

  isSelected(id) { return this.selectedIds.has(id); }
  state() { return { ids: [...this.selectedIds], anchorId: this.anchorId, elements: this.selectedElements }; }

  getBounds() {
    const elements = this.selectedElements;
    if (!elements.length) return null;
    const left = Math.min(...elements.map(element => element.x));
    const top = Math.min(...elements.map(element => element.y));
    const right = Math.max(...elements.map(element => element.x + element.width));
    const bottom = Math.max(...elements.map(element => element.y + element.height));
    this.bounds = { x: left, y: top, width: right - left, height: bottom - top };
    return this.bounds;
  }

  align(edge) {
    const elements = this.selectedElements;
    if (elements.length < 2) return false;
    const bounds = this.getBounds();
    for (const element of elements) {
      if (edge === 'left') element.setGeometry({ x: bounds.x });
      if (edge === 'center') element.setGeometry({ x: bounds.x + (bounds.width - element.width) / 2 });
      if (edge === 'right') element.setGeometry({ x: bounds.x + bounds.width - element.width });
      if (edge === 'top') element.setGeometry({ y: bounds.y });
      if (edge === 'middle') element.setGeometry({ y: bounds.y + (bounds.height - element.height) / 2 });
      if (edge === 'bottom') element.setGeometry({ y: bounds.y + bounds.height - element.height });
    }
    this.emit('change', this.state());
    return true;
  }

  distribute(axis) {
    const elements = [...this.selectedElements].sort((a, b) => a[axis] - b[axis]);
    if (elements.length < 3) return false;
    const first = elements[0];
    const last = elements.at(-1);
    const span = axis === 'x' ? last.x - first.x : last.y - first.y;
    const step = span / (elements.length - 1);
    elements.forEach((element, index) => element.setGeometry({ [axis]: (axis === 'x' ? first.x : first.y) + step * index }));
    this.emit('change', this.state());
    return true;
  }
}

function intersects(rect, element) {
  return element.x < rect.x + rect.width && element.x + element.width > rect.x && element.y < rect.y + rect.height && element.y + element.height > rect.y;
}

