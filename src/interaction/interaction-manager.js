import { EventBus, clamp } from '../core/utils.js';

export class InteractionManager extends EventBus {
  constructor({ canvas, presentation, selection, commands, snap = 8 } = {}) {
    super(); this.canvas = canvas; this.presentation = presentation; this.selection = selection; this.commands = commands; this.snap = snap; this.gesture = null; this._cleanup = [];
  }
  attach() {
    if (!this.canvas) return () => {};
    const down = event => this._pointerDown(event); const move = event => this._pointerMove(event); const up = event => this._pointerUp(event); const key = event => this._keyDown(event);
    this.canvas.addEventListener('pointerdown', down); this.canvas.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('keydown', key);
    this._cleanup = [() => this.canvas.removeEventListener('pointerdown', down), () => this.canvas.removeEventListener('pointermove', move), () => window.removeEventListener('pointerup', up), () => window.removeEventListener('keydown', key)];
    return () => this.detach();
  }
  detach() { this._cleanup.splice(0).forEach(cleanup => cleanup()); this.gesture = null; }
  _pointerDown(event) {
    const node = event.target.closest?.('[data-element-id]'); const id = node?.dataset.elementId; if (!id) { this.selection.clear(); return; }
    this.selection.select(id, { additive: event.shiftKey, toggle: event.metaKey || event.ctrlKey }); const element = this.presentation.getSlide().getElement(id); if (element.locked) return;
    const rect = this.canvas.getBoundingClientRect(); this.gesture = { element, origin: { x: event.clientX, y: event.clientY }, start: { x: element.x, y: element.y }, scale: { x: this.presentation.page.width / rect.width, y: this.presentation.page.height / rect.height } }; this.canvas.setPointerCapture?.(event.pointerId); this.emit('gesture-start', this.gesture);
  }
  _pointerMove(event) { const gesture = this.gesture; if (!gesture) return; const dx = (event.clientX - gesture.origin.x) * gesture.scale.x; const dy = (event.clientY - gesture.origin.y) * gesture.scale.y; gesture.element.setGeometry({ x: snap(gesture.start.x + dx, this.snap), y: snap(gesture.start.y + dy, this.snap) }); this.emit('gesture-change', gesture); }
  _pointerUp() { if (!this.gesture) return; this.emit('gesture-end', this.gesture); this.gesture = null; }
  _keyDown(event) { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); event.shiftKey ? this.commands.redo() : this.commands.undo(); } if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y') { event.preventDefault(); this.commands.redo(); } if (event.key === 'Delete' || event.key === 'Backspace') { for (const element of this.selection.selectedElements) this.presentation.getSlide().removeElement(element.id); this.selection.clear(); } }
}
function snap(value, grid) { return grid > 0 ? Math.round(value / grid) * grid : value; }

