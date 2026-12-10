import fs from 'node:fs';
import path from 'node:path';

for (const f of ['scripts/.env.r2', '.env.local', '.env']) {
  const full = path.resolve(process.cwd(), f);
  if (!fs.existsSync(full)) continue;
  for (const raw of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (k && !process.env[k]) process.env[k] = v;
  }
}

const url = process.env.SUPABASE_URL.replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const endpoint = `${url}/rest/v1/questions?select=id,listening_script&is_published=eq.true&lifecycle_status=eq.active&listening_script=not.is.null&or=(audio_url.is.null,audio_url.eq.)&order=id.asc`;

const res = await fetch(endpoint, {
  headers: { apikey: key, Authorization: `Bearer ${key}` },
});
if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
const data = await res.json();
const filtered = data.filter((x) => typeof x.listening_script === 'string' && x.listening_script.trim().length > 0);
fs.mkdirSync(path.resolve('scripts/factory-out'), { recursive: true });
fs.writeFileSync(path.resolve('scripts/factory-out/all160.json'), JSON.stringify(filtered, null, 2));
console.log(`EXPORTED_COUNT=${filtered.length}`);
