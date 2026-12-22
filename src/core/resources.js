import { EventBus, createId } from './utils.js';

export class ResourceManager extends EventBus {
  constructor({ fetchImpl = globalThis.fetch, maxEntries = 256 } = {}) {
    super();
    this.fetchImpl = fetchImpl;
    this.maxEntries = maxEntries;
    this.entries = new Map();
    this.urlIndex = new Map();
  }

  register(resource, { retain = true } = {}) {
    const value = { id: resource.id ?? createId('resource'), type: resource.type ?? 'binary', url: resource.url ?? null, data: resource.data ?? null, status: resource.status ?? 'ready', error: null, refs: retain ? 1 : 0, metadata: resource.metadata ?? {} };
    this.entries.set(value.id, value);
    if (value.url) this.urlIndex.set(value.url, value.id);
    this.emit('register', value);
    return value;
  }

  retain(id) { const entry = this.entries.get(id); if (!entry) return false; entry.refs += 1; return true; }

  release(id) {
    const entry = this.entries.get(id);
    if (!entry) return false;
    entry.refs = Math.max(0, entry.refs - 1);
    if (entry.refs === 0 && entry.data instanceof Blob) entry.data = null;
    this.emit('release', entry);
    return true;
  }

  get(id) { return this.entries.get(id) ?? null; }

  async load(url, { type = inferType(url), signal, onProgress } = {}) {
    const existingId = this.urlIndex.get(url);
    if (existingId) { this.retain(existingId); return this.entries.get(existingId); }
    if (typeof this.fetchImpl !== 'function') throw new Error('fetch is unavailable');
    const entry = this.register({ url, type, status: 'loading' });
    try {
      const response = await this.fetchImpl(url, { signal });
      if (!response.ok) throw new Error(`Resource request failed (${response.status})`);
      const total = Number(response.headers.get('content-length')) || 0;
      let data;
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        const chunks = [];
        let loaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); loaded += value.byteLength;
          onProgress?.({ loaded, total, ratio: total ? loaded / total : 0 });
        }
        data = new Blob(chunks, { type: response.headers.get('content-type') ?? 'application/octet-stream' });
      } else {
        data = await response.blob();
        onProgress?.({ loaded: data.size, total: data.size, ratio: 1 });
      }
      entry.data = data;
      entry.status = 'ready';
      this.emit('ready', entry);
      this.prune();
      return entry;
    } catch (error) {
      entry.status = 'error'; entry.error = error instanceof Error ? error.message : String(error);
      this.emit('error', entry);
      throw error;
    }
  }

  prune() {
    if (this.entries.size <= this.maxEntries) return;
    for (const [id, entry] of this.entries) {
      if (this.entries.size <= this.maxEntries) break;
      if (entry.refs === 0) { this.entries.delete(id); if (entry.url) this.urlIndex.delete(entry.url); }
    }
  }

  dispose(id) {
    const entry = this.entries.get(id);
    if (!entry || entry.refs > 0) return false;
    this.entries.delete(id); if (entry.url) this.urlIndex.delete(entry.url); this.emit('dispose', entry); return true;
  }

  clear() { for (const entry of this.entries.values()) entry.data = null; this.entries.clear(); this.urlIndex.clear(); this.emit('clear'); }
}

function inferType(url) {
  const value = String(url).toLowerCase();
  if (/\.png|\.jpe?g|\.gif|\.webp|\.avif/.test(value)) return 'image';
  if (/\.svg/.test(value)) return 'svg';
  if (/\.mp4|\.webm|\.mov/.test(value)) return 'video';
  if (/\.mp3|\.wav|\.m4a|\.ogg/.test(value)) return 'audio';
  if (/\.gltf|\.glb/.test(value)) return 'model3d';
  return 'binary';
}

