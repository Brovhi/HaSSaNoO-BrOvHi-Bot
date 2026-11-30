// Tiny JSON "database" for per-group settings. Debounced, atomic writes.
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve('data');
const FILE = path.join(DIR, 'settings.json');
const DEFAULTS = { antilink: false, welcome: false, goodbye: false };

let data = {};
try {
  data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
} catch {
  data = {};
}

let timer = null;

export function flush() {
  clearTimeout(timer);
  timer = null;
  try {
    fs.mkdirSync(DIR, { recursive: true });
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, FILE); // atomic replace -> no corrupt file on crash
  } catch (e) {
    console.error('[db] save failed:', e?.message);
  }
}

const scheduleSave = () => {
  clearTimeout(timer);
  timer = setTimeout(flush, 500);
};

export const getGroup = (jid) => ({ ...DEFAULTS, ...(data[jid] || {}) });

export function setGroup(jid, patch) {
  data[jid] = { ...getGroup(jid), ...patch };
  scheduleSave();
}

export default { getGroup, setGroup, flush };
