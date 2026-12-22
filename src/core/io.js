import { Presentation } from './model.js';
import { deepClone } from './utils.js';

export class Importer { async import() { throw new Error('Importer.import must be implemented'); } }
export class Exporter { async export() { throw new Error('Exporter.export must be implemented'); } }

export class JSONImporter extends Importer {
  async import(input) {
    const data = typeof input === 'string' ? JSON.parse(input) : input;
    return Presentation.fromJSON(data);
  }
}

export class JSONExporter extends Exporter {
  async export(presentation, { pretty = true } = {}) { return JSON.stringify(presentation.toJSON(), null, pretty ? 2 : 0); }
}

export class SvgExporter extends Exporter {
  async export(presentation, { slideId = presentation.activeSlideId } = {}) {
    const slide = presentation.getSlide(slideId);
    if (!slide) throw new Error(`Slide not found: ${slideId}`);
    const { width, height } = presentation.page;
    const body = slide.elements.map(elementToSvg).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${escapeXml(fillColor(slide.background?.fill ?? '#fff'))}"/>${body}</svg>`;
  }
}

export class CanvasExporter extends Exporter {
  async export(presentation, options = {}) {
    if (typeof document === 'undefined') throw new Error('Canvas export requires a browser');
    const svg = await new SvgExporter().export(presentation, options);
    const canvas = document.createElement('canvas'); canvas.width = presentation.page.width; canvas.height = presentation.page.height;
    const context = canvas.getContext('2d'); const image = new Image();
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await new Promise((resolve, reject) => { image.onload = () => { context.drawImage(image, 0, 0); resolve(); }; image.onerror = reject; image.src = dataUrl; });
    return canvas;
  }
}

export class LegacyHtmlImporter extends Importer {
  async import(input, { baseUrl = '' } = {}) {
    if (typeof DOMParser === 'undefined') throw new Error('LegacyHtmlImporter requires a browser DOMParser');
    const html = typeof input === 'string' ? input : await input.text();
    const document = new DOMParser().parseFromString(html, 'text/html');
    const presentation = Presentation.createDefault();
    presentation.slides = [];
    const slides = [...document.querySelectorAll('.slide')];
    for (const slideNode of slides) presentation.addSlide(convertLegacySlide(slideNode, baseUrl));
    if (!presentation.slides.length) presentation.addSlide();
    presentation.activeSlideId = presentation.slides[0].id;
    return presentation;
  }
}

function convertLegacySlide(node, baseUrl) {
  const slide = { name: node.querySelector('h1,h2')?.textContent?.trim() ?? '', background: { fill: '#ffffff' }, elements: [] };
  const heading = node.querySelector('h1,h2');
  if (heading) slide.elements.push({ type: 'text', text: heading.textContent.trim(), x: 80, y: 60, width: 900, height: 80, style: { fontSize: 48, fontWeight: 700 } });
  let index = 0;
  for (const child of node.querySelectorAll(':scope > *')) {
    if (child === heading) continue;
    const text = child.textContent?.trim();
    if (child.matches('img')) slide.elements.push({ type: 'image', src: absolutize(child.getAttribute('src'), baseUrl), alt: child.getAttribute('alt') ?? '', x: 80, y: 160 + index * 70, width: 480, height: 300 });
    else if (child.matches('svg')) slide.elements.push({ type: 'svg', svg: child.outerHTML, x: 80, y: 160 + index * 70, width: 640, height: 360 });
    else if (child.matches('video,audio')) slide.elements.push({ type: 'media', mediaType: child.tagName.toLowerCase(), src: absolutize(child.getAttribute('src'), baseUrl), x: 80, y: 160 + index * 70, width: 640, height: 360 });
    else if (text) slide.elements.push({ type: 'text', text, x: 80, y: 160 + index * 70, width: 1000, height: 60, style: { fontSize: 26 } });
    index += 1;
  }
  return slide;
}

function absolutize(value, baseUrl) { if (!value) return ''; try { return new URL(value, baseUrl || globalThis.location?.href).href; } catch { return value; } }
function fillColor(fill) { return typeof fill === 'string' ? fill : fill?.color ?? '#ffffff'; }
function elementToSvg(element) {
  const x = element.x, y = element.y, width = element.width, height = element.height;
  const transform = `transform="rotate(${element.rotation} ${x + width / 2} ${y + height / 2})"`;
  if (element.type === 'text') return `<text x="${x}" y="${y + Number(element.style.fontSize ?? 28)}" ${transform} fill="${escapeXml(element.style.color ?? '#111827')}" font-family="${escapeXml(element.style.fontFamily ?? 'sans-serif')}" font-size="${element.style.fontSize ?? 28}" font-weight="${element.style.fontWeight ?? 400}">${escapeXml(element.text)}</text>`;
  if (element.type === 'shape') return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${element.radius ?? 0}" ${transform} fill="${escapeXml(fillColor(element.fill))}" stroke="${escapeXml(element.stroke?.color ?? 'none')}" stroke-width="${element.stroke?.width ?? 0}"/>`;
  if (element.type === 'svg') return `<g transform="translate(${x} ${y}) scale(${width / 100} ${height / 100})">${element.svg}</g>`;
  return '';
}
function escapeXml(value) { return String(value).replace(/[<>&"']/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[char])); }

