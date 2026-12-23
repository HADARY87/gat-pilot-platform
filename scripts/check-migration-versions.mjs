import { readdir } from 'node:fs/promises';

const directory = new URL('../supabase/migrations/', import.meta.url);
const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
if (files.length === 0) throw new Error('No SQL migrations found.');

const byVersion = new Map();
const unrecognized = [];
for (const file of files) {
  const version = /^(\d+)_/.exec(file)?.[1];
  if (!version) {
    unrecognized.push(file);
    continue;
  }
  const names = byVersion.get(version) ?? [];
  names.push(file);
  byVersion.set(version, names);
}

console.log(`Found ${files.length} SQL migrations. Read-only report; no database connection.`);
for (const [version, names] of byVersion) {
  if (names.length > 1) {
    console.warn(`Repeated migration version ${version} (${names.length}):\n  ${names.join('\n  ')}`);
  }
}
for (const file of unrecognized) console.warn(`Unrecognized migration filename: ${file}`);
