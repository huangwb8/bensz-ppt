import test from 'node:test';
import assert from 'node:assert/strict';
import { Presentation, Slide, TextElement, ShapeElement, CommandManager, SelectionManager, JSONImporter, JSONExporter } from '../src/index.js';

test('presentation creates, duplicates, moves and serializes slides', async () => {
  const presentation = Presentation.createDefault();
  const first = presentation.getSlide();
  first.addElement(new TextElement({ text: 'Hello' }));
  const second = presentation.duplicateSlide(first.id);
  assert.equal(presentation.slides.length, 2);
  assert.notEqual(first.id, second.id);
  presentation.moveSlide(second.id, 0);
  assert.equal(presentation.slides[0].id, second.id);
  const json = await new JSONExporter().export(presentation);
  const loaded = await new JSONImporter().import(json);
  assert.equal(loaded.slides.length, 2);
  assert.equal(loaded.slides[1].elements[0].text, 'Hello');
});

test('command manager undoes and redoes element changes', () => {
  const presentation = Presentation.createDefault();
  const slide = presentation.getSlide();
  const shape = slide.addElement(new ShapeElement({ x: 10 }));
  const commands = new CommandManager(presentation);
  commands.execute({ label: 'move', do: () => shape.setGeometry({ x: 100 }), undo: () => shape.setGeometry({ x: 10 }) });
  assert.equal(shape.x, 100);
  commands.undo();
  assert.equal(shape.x, 10);
  commands.redo();
  assert.equal(shape.x, 100);
});

test('selection manager supports multiselect and alignment', () => {
  const presentation = Presentation.createDefault();
  const slide = presentation.getSlide();
  const a = slide.addElement(new ShapeElement({ x: 10, y: 20 }));
  const b = slide.addElement(new ShapeElement({ x: 200, y: 100 }));
  const selection = new SelectionManager({ presentation });
  selection.select(a.id); selection.select(b.id, { additive: true });
  assert.equal(selection.selectedElements.length, 2);
  selection.align('top');
  assert.equal(a.y, b.y);
});
