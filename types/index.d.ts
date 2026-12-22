export interface Geometry { x?: number; y?: number; width?: number; height?: number; rotation?: number; opacity?: number; locked?: boolean; }
export interface ElementProps extends Geometry { id?: string; type?: string; style?: Record<string, unknown>; metadata?: Record<string, unknown>; }
export class EventBus { on(type: string, listener: (payload: any) => void): () => void; off(type: string, listener: (payload: any) => void): void; emit(type: string, payload?: any): void; }
export class Element extends EventBus { id: string; type: string; x: number; y: number; width: number; height: number; rotation: number; opacity: number; locked: boolean; style: Record<string, any>; constructor(props?: ElementProps); setGeometry(patch: Geometry): boolean; setStyle(patch: Record<string, unknown>): boolean; clone(): Element; toJSON(): Record<string, any>; static fromJSON(data: any, options?: { newId?: boolean }): Element; }
export class TextElement extends Element { text: string; runs: any[]; paragraphs: any[]; hyperlink: string | null; constructor(props?: ElementProps & { text?: string }); setText(text: string): boolean; }
export class ShapeElement extends Element { shape: string; fill: any; stroke: any; constructor(props?: ElementProps & { shape?: string }); }
export class ImageElement extends Element { src: string | null; resourceId: string | null; alt: string; constructor(props?: ElementProps & { src?: string; resourceId?: string }); }
export class SvgElement extends Element { svg: string; constructor(props?: ElementProps & { svg?: string }); }
export class TableElement extends Element { cells: any[][]; setCell(row: number, column: number, value: any): boolean; constructor(props?: ElementProps); }
export class ChartElement extends Element { chartType: string; labels: string[]; series: any[]; constructor(props?: ElementProps); }
export class MediaElement extends Element { mediaType: string; src: string | null; constructor(props?: ElementProps); }
export class GroupElement extends Element { children: Element[]; addChild(element: Element): Element; removeChild(id: string): Element | null; constructor(props?: ElementProps); }
export class Model3DElement extends Element { src: string | null; poster: string | null; constructor(props?: ElementProps); }
export class Theme { constructor(props?: any); toJSON(): any; static fromJSON(data?: any): Theme; }
export class Layout { constructor(props?: any); toJSON(): any; static fromJSON(data?: any): Layout; }
export class SlideMaster { constructor(props?: any); toJSON(): any; static fromJSON(data?: any): SlideMaster; }
export class Animation { constructor(props?: any); toJSON(): any; static fromJSON(data?: any): Animation; }
export class Transition { constructor(props?: any); toJSON(): any; static fromJSON(data?: any): Transition; }
export class Slide extends EventBus { id: string; elements: Element[]; animations: Animation[]; constructor(props?: any); addElement(element: Element | any): Element; removeElement(id: string): Element | null; getElement(id: string): Element | null; duplicateElement(id: string): Element | null; toJSON(): any; static fromJSON(data?: any): Slide; }
export class Presentation extends EventBus { slides: Slide[]; activeSlideId: string | null; page: any; constructor(props?: any); addSlide(slide?: Slide, index?: number): Slide; removeSlide(id: string): Slide | null; duplicateSlide(id: string, index?: number): Slide | null; moveSlide(id: string, toIndex: number): boolean; getSlide(id?: string | null): Slide | null; setActiveSlide(id: string): boolean; toJSON(): any; static fromJSON(data?: any): Presentation; static createDefault(): Presentation; }
export class HistoryManager extends EventBus { undo(): any; redo(): any; clear(): void; }
export class CommandManager extends EventBus { constructor(target: any, options?: any); execute(command: any): any; undo(): boolean; redo(): boolean; begin(label?: string): any; commit(): boolean; rollback(): boolean; }
export class SelectionManager extends EventBus { constructor(options?: any); selectedElements: Element[]; select(id: string, options?: any): boolean; selectMany(ids: string[], options?: any): void; clear(): void; align(edge: string): boolean; distribute(axis: string): boolean; }
export class ResourceManager extends EventBus { constructor(options?: any); register(resource: any, options?: any): any; load(url: string, options?: any): Promise<any>; retain(id: string): boolean; release(id: string): boolean; dispose(id: string): boolean; clear(): void; }
export class Renderer extends EventBus { constructor(container: HTMLElement, options?: any); render(...args: any[]): any; dispose(): void; }
export class DOMRenderer extends Renderer { render(presentation: Presentation, slideId?: string): HTMLElement; renderThumbnail(slide: Slide, options?: any): HTMLElement; markDirty(id: string): void; }
export class InteractionManager extends EventBus { constructor(options?: any); attach(): () => void; detach(): void; }
export class Importer { import(input: any, options?: any): Promise<any>; }
export class Exporter { export(presentation: Presentation, options?: any): Promise<any>; }
export class JSONImporter extends Importer {}
export class JSONExporter extends Exporter {}
export class SvgExporter extends Exporter {}
export class CanvasExporter extends Exporter {}
export class LegacyHtmlImporter extends Importer {}
export class PluginManager { install(plugin: any, api?: any): any; uninstall(name: string, api?: any): boolean; registerElement(type: string, Ctor: any): void; registerRenderer(type: string, renderer: any): void; }
export class Model3DResource extends EventBus { constructor(props?: any); retain(): this; release(): number; }
export class Model3DLoader extends EventBus { constructor(options?: any); load(url: string, options?: any): Promise<Model3DResource>; release(url: string): boolean; static supportsWebGL(canvas?: HTMLCanvasElement): boolean; }
export class Model3DController extends EventBus { constructor(element: Model3DElement, options?: any); load(options?: any): Promise<Model3DResource | null>; rotate(dx: number, dy: number): void; scale(delta: number): void; panBy(dx: number, dy: number): void; play(): void; pause(): void; seek(time: number): void; dispose(): void; }
export class Model3DRenderer extends EventBus { constructor(node: HTMLElement, options?: any); setResource(resource: Model3DResource): void; dispose(): void; }
export class Model3DAnimation extends EventBus { play(): void; pause(): void; seek(time: number): void; state(): any; }
export class Model3DInteraction extends EventBus { constructor(options: any); attach(node: HTMLElement): () => void; }
export function registerElementType(type: string, Ctor: any): void;
export const elementRegistry: Map<string, any>;
export const pluginManager: PluginManager;
