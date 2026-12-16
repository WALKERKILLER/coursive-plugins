// Platform-independent host packages use an explicit file list. The release
// worker never runs plugin code, lifecycle hooks or dependency installers.
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export function generalKinds(pkg) {
  const c = pkg.coursive;
  const runtime = c.runtime ?? [];
  if (!Array.isArray(runtime) || runtime.some(r => r.kind !== 'pi')) {
    throw Error('use the source packer for process runtimes');
  }
  const contributes = c.contributes ?? {};
  const kinds = [];
  if (runtime.some(r => r.kind === 'pi')) kinds.push('agent');
  if (runtime.some(r => r.skills?.length)) kinds.push('skills');
  if (['pages', 'slots', 'views'].some(key => contributes[key]?.length)) kinds.push('views');
  if (contributes.actions?.length) kinds.push('actions');
  if (!kinds.length || contributes.sources?.length) throw Error('expected a general host plugin');
  return kinds;
}

export async function hostFiles(root, pkg) {
  generalKinds(pkg);
  if (!pkg.coursive.api || ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies']
      .some(key => Object.keys(pkg[key] ?? {}).length)) throw Error('expected a self-contained v3 package');
  if (!Array.isArray(pkg.files) || pkg.files.length > 255) throw Error('list up to 255 exact files in package.json');
  const names = ['package.json', ...pkg.files].sort();
  if (new Set(names.map(n => n.toLowerCase())).size !== names.length) throw Error('duplicate package path');
  for (const r of pkg.coursive.runtime ?? []) {
    for (const entry of [r.entry, ...(r.skills ?? [])]) {
      if (typeof entry !== 'string' || !names.includes(entry.replace(/^\.\//, ''))) throw Error('runtime entry missing from files');
    }
  }
  const entries = [];
  let bytes = 0;
  for (const name of names) {
    const parts = name.split('/');
    if (name.length > 92 || parts.some(n => !/^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(n) ||
        n.endsWith('.') || n.toLowerCase() === 'node_modules')) throw Error('unsafe package path');
    let path = root;
    for (const part of parts) {
      path = join(path, part);
      if ((await lstat(path)).isSymbolicLink()) throw Error('symbolic link in package');
    }
    const file = await lstat(path);
    if (!file.isFile() || file.size > 1024 * 1024 || (bytes += file.size) > 8 * 1024 * 1024) {
      throw Error('expected small regular plugin files');
    }
    entries.push(['package/' + name, await readFile(path), 0o644]);
  }
  return entries;
}

// Reject attempts to take over an ID or rewrite an already signed version.
// Official versions are copied from the published index, never rebuilt in it.
export function assertHistory(published, submitted, official) {
  for (const old of published.plugins) {
    if (old.official !== official.has(old.id)) throw Error('official ownership changed for ' + old.id);
    if (old.official) continue;
    const current = submitted.plugins.find(p => p.id === old.id);
    if (!current) continue; // Maintainers can delist an entire third-party entry.
    for (const version of old.versions) {
      const next = current.versions.find(v => v.version === version.version);
      if (JSON.stringify(next) !== JSON.stringify(version)) throw Error('published version changed for ' + old.id + '@' + version.version);
    }
  }
}
