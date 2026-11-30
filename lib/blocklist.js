import config from '../config.js';
import { userOf } from './utils.js';

const base = config.blockedNumbers.map((n) => String(n).replace(/\D/g, ''));
let blocked = new Set(base);

export async function refreshBlocklist(sock) {
  try {
    const list = await sock.fetchBlocklist();
    blocked = new Set([...base, ...(list || []).filter(Boolean).map(userOf)]);
  } catch (e) {
    console.error('[blocklist] refresh failed:', e?.message);
  }
}

export const isBlocked = (jids) => jids.some((j) => blocked.has(userOf(j)));
