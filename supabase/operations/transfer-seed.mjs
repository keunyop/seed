import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = 'test-results/operations';
const config = JSON.parse(fs.readFileSync(path.join(root, 'target-config.json'), 'utf8'));
const sourceEnv = path.join(root, 'source.env');
if (!fs.existsSync(sourceEnv)) fs.copyFileSync('.env.local', sourceEnv, fs.constants.COPYFILE_EXCL);
const env = Object.fromEntries(fs.readFileSync(sourceEnv, 'utf8').split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => {
  const index = line.indexOf('=');
  return [line.slice(0, index), line.slice(index + 1).trim().replace(/^["']|["']$/g, '')];
}));
const source = { url: env.NEXT_PUBLIC_SUPABASE_URL, key: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, schema: 'public' };
const target = { ...config, schema: 'seed' };
if (source.url !== 'https://rwkoxxdmfuscmxufuqvt.supabase.co' || target.url !== 'https://tfkhnrbshvyfmrzxqfmq.supabase.co') throw new Error('Unexpected migration project');
const tables = ['organizations', 'teachers', 'classes', 'children', 'child_parents', 'attendance_sessions', 'attendance_records', 'attendance_memos', 'family_open_app_state'];
async function request(db, table, { method = 'GET', query = '', body } = {}) {
  const response = await fetch(db.url + '/rest/v1/' + table + '?' + query, {
    method,
    headers: { apikey: db.key, 'Accept-Profile': db.schema, 'Content-Profile': db.schema, 'Content-Type': 'application/json', ...(body ? { Prefer: 'resolution=merge-duplicates,return=minimal' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(table + ': HTTP ' + response.status + ' / ' + (error.code ?? 'unknown'));
  }
  return response.status === 204 || method !== 'GET' ? null : response.json();
}
async function read(db, table) {
  const rows = [];
  const limit = ['children', 'teachers'].includes(table) ? 25 : 500;
  for (let offset = 0; ; offset += limit) {
    const page = await request(db, table, { query: 'select=*&order=id&limit=' + limit + '&offset=' + offset });
    rows.push(...page);
    if (page.length < limit) return rows;
  }
}
function protect(value, decrypt = false) {
  const operation = decrypt ? 'Unprotect' : 'Protect';
  const ps = "Add-Type -AssemblyName System.Security; [Console]::InputEncoding=[Text.Encoding]::UTF8; $bytes=[Convert]::FromBase64String([Console]::In.ReadToEnd()); $result=[Security.Cryptography.ProtectedData]::" + operation + "($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($result))";
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { input: value.toString('base64'), encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: 60000 });
  if (result.status !== 0 || result.error) throw new Error('Windows user-bound backup encryption failed');
  return Buffer.from(result.stdout.trim(), 'base64');
}
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}
function digest(rows) { return createHash('sha256').update(JSON.stringify(canonical(rows))).digest('hex'); }
const [mode, backupFile] = process.argv.slice(2);
if (mode === 'backup') {
  const data = {};
  for (const table of tables) { data[table] = await read(source, table); console.log('Backed up', table, data[table].length); }
  const snapshot = { source: source.url, capturedAt: new Date().toISOString(), data };
  const file = path.join(root, 'seed-' + Date.now() + '.dpapi');
  fs.writeFileSync(file, protect(Buffer.from(JSON.stringify(snapshot))));
  console.log('Encrypted backup:', file);
} else if (['copy', 'verify', 'inspect'].includes(mode)) {
  if (!backupFile || !path.resolve(backupFile).startsWith(path.resolve(root) + path.sep)) throw new Error('Backup must be inside operations directory');
  const snapshot = JSON.parse(protect(fs.readFileSync(backupFile), true).toString('utf8'));
  if (snapshot.source !== source.url) throw new Error('Backup source mismatch');
  if (mode === 'copy') {
    if (process.env.SEED_ALLOW_RESTORE !== source.url + '->' + target.url) throw new Error('Explicit SEED_ALLOW_RESTORE confirmation is required');
    for (const table of tables) {
      const rows = snapshot.data[table];
      for (let i = 0; i < rows.length; i += 10) await request(target, table, { method: 'POST', query: 'on_conflict=id', body: rows.slice(i, i + 10) });
      console.log('Copied', table, rows.length);
    }
  }
  const manifest = [];
  for (const table of tables) {
    const expected = snapshot.data[table];
    if (mode !== 'inspect') {
      const actual = await read(target, table);
      if (digest(actual) !== digest(expected)) throw new Error('Full row comparison failed for ' + table);
    }
    manifest.push({ table, rows: expected.length, sha256: digest(expected) });
  }
  fs.writeFileSync(path.join(root, 'verified-manifest.json'), JSON.stringify({ capturedAt: snapshot.capturedAt, backupFile, manifest }, null, 2));
  console.log(mode === 'inspect' ? 'Backup decryption verified' : 'Every row and field matches', JSON.stringify(manifest));
} else throw new Error('Usage: node test-results/operations/transfer.mjs backup | copy/verify/inspect <backup.dpapi>');
