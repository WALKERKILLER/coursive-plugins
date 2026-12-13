import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { assertHistory, generalKinds, hostFiles } from './general.mjs';

async function fixture(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'cp-host-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const root = join(cwd, 'plugins', 'canvas-example');
  await cp('templates/canvas-plugin', root, { recursive: true });
  return { cwd, root, pkg: JSON.parse(await readFile(join(root, 'package.json'))) };
}

test('pack creates a deterministic any artifact and no simulator data', async t => {
  const { cwd, pkg } = await fixture(t);
  const run = async () => {
    execFileSync(process.execPath, [resolve('scripts/pack-sources.mjs'), '--all', '--out', 'out'], { cwd });
    const [item] = JSON.parse(await readFile(join(cwd, 'out', 'index.json'))).plugins;
    assert.deepEqual(item.kinds, ['agent', 'views', 'actions']);
    const [v] = item.versions;
    assert.equal(v.engine, pkg.coursive.api);
    assert.equal(v.artifacts.length, 1);
    const [a] = v.artifacts;
    assert.equal(a.platform, 'any');
    const bytes = await readFile(join(cwd, 'out', a.url));
    assert.equal(a.size, bytes.length);
    assert.equal(a.sha256, createHash('sha256').update(bytes).digest('hex'));
    const tar = gunzipSync(bytes);
    assert.ok(tar.includes('package/index.mjs'));
    assert.ok(!tar.includes('sim/cases.json'));
    return bytes;
  };
  assert.deepEqual(await run(), await run());
});

test('host package rejects missing modules, links, traversal and large files', async t => {
  const { root, pkg } = await fixture(t);
  await assert.rejects(hostFiles(root, { ...pkg, files: [] }), /missing/);
  await assert.rejects(hostFiles(root, { ...pkg, dependencies: { demo: '1' } }), /self-contained/);
  await symlink('index.mjs', join(root, 'link'));
  await writeFile(join(root, 'large'), Buffer.alloc(1024 * 1024 + 1));
  for (const name of ['../x', '.env', 'link', 'large', 'Index.mjs']) {
    await assert.rejects(hostFiles(root, { ...pkg, files: [...pkg.files, name] }));
  }
  delete pkg.coursive.runtime;
  assert.deepEqual(generalKinds(pkg), ['views', 'actions']);
});

test('published version and ownership are immutable', () => {
  const old = { plugins: [{ id: 'demo', official: false, versions: [{ version: '1.0.0', artifacts: [{ sha256: 'old' }] }] }] };
  const next = structuredClone(old);
  next.plugins[0].versions.unshift({ version: '2.0.0' });
  assertHistory(old, next, new Set());
  assert.throws(() => assertHistory(old, next, new Set(['demo'])), /ownership/);
  next.plugins[0].versions[1].artifacts[0].sha256 = 'changed';
  assert.throws(() => assertHistory(old, next, new Set()), /published version/);
});
