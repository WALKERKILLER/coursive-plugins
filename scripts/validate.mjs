#!/usr/bin/env node
// validate.mjs — check index.json and mirrors.json against the marketplace contract.
// The contract is owned by Coursive's plugin marketplace spec:
// https://github.com/WALKERKILLER/Coursive/blob/main/docs/specs/0025-plugin-marketplace.md
// Usage: node scripts/validate.mjs [--artifacts] [--signed <dir>]
//   --artifacts  also download every artifact and check its size and SHA-256.
//   --signed     check <dir>/index.json, the published index, instead of this
//                branch's index.json, and require <dir>/index.json.sig to be
//                a valid signature by minisign.pub.
// Zero dependencies; Node >= 18.
import { createHash } from 'node:crypto';
import { hostFiles } from './general.mjs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import process from 'node:process';
import { verifyMinisign } from './minisign.mjs';

const ID = /^[a-z][a-z0-9-]{1,31}$/;
const RESERVED = new Set(['catalog', 'catalogs', 'install', 'third-party']);
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SHA256 = /^[a-f0-9]{64}$/;
const ICON = /^[a-z0-9_]{1,40}$/;
const DATA_ICON = /^data:image\/(png|webp|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_ICON_CHARS = Math.ceil((256 * 1024) / 3) * 4 + 64;
const CATEGORIES = new Set(['notes', 'visualize', 'review', 'programming', 'connector', 'tutor', 'assignment', 'source']);
const KINDS = new Set(['agent', 'skills', 'views', 'actions', 'sources']);
const PLATFORMS = new Set(['any', 'linux-x64', 'linux-arm64', 'windows-x64', 'macos-arm64', 'macos-x64']);
const MIRROR_KINDS = new Set(['raw', 'release', 'archive']);

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);

function artifactHostAllowed(url) {
  let parsed;
  try { parsed = new URL(url); } catch { return false; }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.host === 'raw.githubusercontent.com') return true;
  return parsed.host === 'github.com' && /^\/[^/]+\/[^/]+\/releases\/download\//.test(parsed.pathname);
}

function checkIndex(index) {
  if (index.schemaVersion !== 1) fail('index.json', 'schemaVersion must be 1');
  if (Number.isNaN(Date.parse(index.generatedAt))) fail('index.json', 'generatedAt must be an ISO 8601 time');
  if (!Array.isArray(index.plugins)) { fail('index.json', 'plugins must be an array'); return []; }
  const ids = new Set();
  const artifacts = [];
  for (const [i, plugin] of index.plugins.entries()) {
    const where = `index.json plugins[${i}] ${plugin.id ?? ''}`.trim();
    if (!ID.test(plugin.id ?? '') || RESERVED.has(plugin.id)) fail(where, 'id must match [a-z][a-z0-9-]{1,31} and not be reserved');
    if (ids.has(plugin.id)) fail(where, 'duplicate id');
    ids.add(plugin.id);
    if (!plugin.title || plugin.title.length > 40) fail(where, 'title is required, at most 40 characters');
    if (!plugin.summary || plugin.summary.length > 120) fail(where, 'summary is required, at most 120 characters');
    if (!plugin.author) fail(where, 'author is required');
    if (plugin.icon !== undefined && !ICON.test(plugin.icon) && !(DATA_ICON.test(plugin.icon) && plugin.icon.length <= MAX_ICON_CHARS)) {
      fail(where, 'icon must be a Material Symbols name or a base64 PNG, WebP or SVG data: URL of at most 256 KiB');
    }
    if (!/^https:\/\//.test(plugin.homepage ?? '')) fail(where, 'homepage must be an HTTPS URL');
    for (const c of plugin.categories ?? []) if (!CATEGORIES.has(c)) fail(where, `unknown category ${c}`);
    if (!plugin.kinds?.length || plugin.kinds.some((k) => !KINDS.has(k))) fail(where, `kinds must be a non-empty subset of ${[...KINDS].join(', ')}`);
    if (typeof plugin.official !== 'boolean') fail(where, 'official must be true or false');
    if (!plugin.versions?.length) { fail(where, 'at least one version is required'); continue; }
    const versions = new Set();
    for (const v of plugin.versions) {
      const at = `${where}@${v.version}`;
      if (!SEMVER.test(v.version ?? '')) fail(at, 'version must be semver');
      if (versions.has(v.version)) fail(at, 'duplicate version');
      versions.add(v.version);
      if (!v.engine) fail(at, 'engine range is required');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.published ?? '')) fail(at, 'published must be YYYY-MM-DD');
      if (!v.artifacts?.length) { fail(at, 'at least one artifact is required'); continue; }
      const platforms = new Set();
      for (const a of v.artifacts) {
        if (!PLATFORMS.has(a.platform)) fail(at, `unknown platform ${a.platform}`);
        if (platforms.has(a.platform)) fail(at, `duplicate artifact for ${a.platform}`);
        platforms.add(a.platform);
        if (!artifactHostAllowed(a.url)) fail(at, `artifact URL must be a GitHub release asset or raw file: ${a.url}`);
        if (!SHA256.test(a.sha256 ?? '')) fail(at, 'sha256 must be 64 lowercase hex characters');
        if (!Number.isInteger(a.size) || a.size <= 0) fail(at, 'size must be a positive integer');
        artifacts.push({ at, ...a });
      }
      if (platforms.has('any') && platforms.size > 1) fail(at, '"any" cannot be combined with platform artifacts');
    }
  }
  return artifacts;
}

function checkMirrors(list) {
  if (list.schemaVersion !== 1) fail('mirrors.json', 'schemaVersion must be 1');
  if (!Array.isArray(list.mirrors)) { fail('mirrors.json', 'mirrors must be an array'); return; }
  const ids = new Set();
  for (const m of list.mirrors) {
    const where = `mirrors.json ${m.id ?? '?'}`;
    if (!ID.test(m.id ?? '')) fail(where, 'id must match [a-z][a-z0-9-]{1,31}');
    if (ids.has(m.id)) fail(where, 'duplicate id');
    ids.add(m.id);
    if (!m.name) fail(where, 'name is required');
    if (!m.kinds?.length || m.kinds.some((k) => !MIRROR_KINDS.has(k))) fail(where, 'kinds must be a non-empty subset of raw, release, archive');
    const t = m.template ?? '';
    if (m.id === 'direct') { if (t !== '{url}') fail(where, 'direct must use the template {url}'); continue; }
    if (!t.startsWith('https://')) fail(where, 'template must be HTTPS');
    const whole = t.includes('{url}') || t.includes('{path}');
    const parts = ['{owner}', '{repo}', '{ref}', '{file}'].every((p) => t.includes(p));
    if (!whole && !parts) fail(where, 'template needs {url}, {path}, or {owner} {repo} {ref} {file}');
    if (parts && !whole && m.kinds.some((k) => k !== 'raw')) fail(where, 'an {owner}/{repo}/{ref}/{file} template serves raw files only');
  }
  if (!ids.has('direct')) fail('mirrors.json', 'the direct entry is required');
}

async function checkArtifact(a) {
  const response = await fetch(a.url, { redirect: 'follow' });
  if (!response.ok) { fail(a.at, `download failed with HTTP ${response.status}: ${a.url}`); return; }
  const body = Buffer.from(await response.arrayBuffer());
  if (body.length !== a.size) fail(a.at, `size ${body.length} does not match ${a.size}`);
  if (createHash('sha256').update(body).digest('hex') !== a.sha256) fail(a.at, 'sha256 does not match the downloaded artifact');
}

// Check unpublished manifests too. They do not appear in main's index.
for (const dir of await readdir('plugins', { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const root = join('plugins', dir.name);
  try {
    const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    const c = pkg.coursive;
    if (!c?.api || c.id !== dir.name || !ID.test(c.id) || RESERVED.has(c.id) || !SEMVER.test(pkg.version)) fail(root, 'invalid v3 identity or version');
    if (!c?.title || c.title.length > 40 || !c.summary || c.summary.length > 120) fail(root, 'invalid title or summary');
    for (const category of c.categories ?? []) if (!CATEGORIES.has(category)) fail(root, 'unknown category ' + category);
    if (!c.contributes?.sources?.length) await hostFiles(root, pkg);
  } catch (error) { fail(root, error.message); }
}

const signedDir = process.argv.includes('--signed') ? process.argv[process.argv.indexOf('--signed') + 1] : null;
const indexBytes = await readFile(join(signedDir ?? '.', 'index.json'));
const index = JSON.parse(indexBytes.toString('utf8'));
const artifacts = checkIndex(index);
// Official plugins reach the published index only through the publish workflow.
if (!signedDir) for (const p of index.plugins ?? []) if (p.official) fail(`index.json ${p.id}`, 'official plugins are published from plugins/, not listed here');
if (signedDir) {
  let ok = false;
  try { ok = verifyMinisign(indexBytes, await readFile(join(signedDir, 'index.json.sig'), 'utf8'), await readFile('minisign.pub', 'utf8')); } catch (e) { fail('index.json.sig', e.message); }
  if (!ok) fail('index.json.sig', 'missing or not a valid signature of index.json by minisign.pub');
}
checkMirrors(JSON.parse(await readFile('mirrors.json', 'utf8')));
if (process.argv.includes('--artifacts')) for (const a of artifacts) await checkArtifact(a);
if (errors.length) {
  for (const e of errors) console.error(`validate: ${e}`);
  process.exit(1);
}
console.log(`validate: OK (${artifacts.length} artifacts${process.argv.includes('--artifacts') ? ' downloaded and verified' : ''})`);
