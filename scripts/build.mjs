import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(resolve(root, 'src'), dist, { recursive: true });
const files = [];
async function walk(directory) {
  for (const entry of await (await import('node:fs/promises')).readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.name.endsWith('.js')) files.push(path);
  }
}
await walk(dist);
for (const file of files) {
  let declaration = `export * from "./${file.split('/').at(-1)}";\n`;
  if (file === resolve(dist, 'index.js')) declaration = [
    'export * from "./core/utils.js";', 'export * from "./core/elements.js";', 'export * from "./core/model.js";',
    'export * from "./core/commands.js";', 'export * from "./core/selection.js";', 'export * from "./core/resources.js";',
    'export * from "./core/io.js";', 'export * from "./core/plugins.js";', 'export * from "./renderers/dom-renderer.js";',
    'export * from "./interaction/interaction-manager.js";', 'export * from "./model3d/index.js";'
  ].join('\n') + '\n';
  if (file === resolve(dist, 'model3d/index.js')) declaration = 'export * from "./index.js";\n';
  await writeFile(file.replace(/\.js$/, '.d.ts'), declaration);
}
await cp(resolve(root, 'types/index.d.ts'), resolve(dist, 'index.d.ts'));
await writeFile(resolve(dist, 'model3d/index.d.ts'), 'export * from "../index.js";\n');
await cp(resolve(root, 'examples'), resolve(dist, 'examples'), { recursive: true });
console.log(`Built ${files.length} JavaScript modules and type declaration stubs in dist/`);

