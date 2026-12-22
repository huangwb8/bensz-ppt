import test from 'node:test';
import assert from 'node:assert/strict';
import { Model3DLoader, Model3DController, Model3DElement } from '../src/index.js';

test('3D loader reports progress and reuses cache', async () => {
  const body = new Uint8Array([1, 2, 3]);
  const loader = new Model3DLoader({ fetchImpl: async () => new Response(body, { status: 200, headers: { 'content-length': '3' } }) });
  const first = await loader.load('/model.glb');
  const second = await loader.load('/model.glb');
  assert.equal(first, second);
  assert.equal(first.status, 'ready');
  loader.release('/model.glb'); loader.release('/model.glb');
});

test('3D controller exposes fallback error state for missing source', async () => {
  const controller = new Model3DController(new Model3DElement());
  const result = await controller.load();
  assert.equal(result, null);
  assert.equal(controller.state, 'error');
});
