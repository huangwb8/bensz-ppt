import { performance } from 'node:perf_hooks';
import { Presentation, Slide, ShapeElement, TextElement } from '../src/index.js';

const presentation = new Presentation();
const start = performance.now();
const slide = presentation.addSlide(new Slide());
for (let index = 0; index < 100; index += 1) {
  slide.addElement(index % 2 ? new TextElement({ text: `Element ${index}` }) : new ShapeElement({ x: index * 3, y: index * 2 }));
}
const createMs = performance.now() - start;
const serializationStart = performance.now();
const json = JSON.stringify(presentation.toJSON());
const serializationMs = performance.now() - serializationStart;
console.log(JSON.stringify({ elements: slide.elements.length, createMs: Number(createMs.toFixed(2)), serializationMs: Number(serializationMs.toFixed(2)), bytes: json.length }, null, 2));

