export class PluginManager {
  constructor() { this.plugins = new Map(); this.elements = new Map(); this.renderers = new Map(); this.importers = new Map(); this.exporters = new Map(); }
  install(plugin, api = this) { if (!plugin?.name || typeof plugin.install !== 'function') throw new TypeError('Plugin requires name and install(api)'); plugin.install(api); this.plugins.set(plugin.name, plugin); return plugin; }
  uninstall(name, api = this) { const plugin = this.plugins.get(name); if (!plugin) return false; plugin.uninstall?.(api); this.plugins.delete(name); return true; }
  registerElement(type, Ctor) { this.elements.set(type, Ctor); }
  registerRenderer(type, renderer) { this.renderers.set(type, renderer); }
  registerImporter(type, importer) { this.importers.set(type, importer); }
  registerExporter(type, exporter) { this.exporters.set(type, exporter); }
}

export const pluginManager = new PluginManager();

