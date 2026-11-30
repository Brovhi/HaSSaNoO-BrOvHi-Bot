// Small TTL + size-capped cache so we don't hit WhatsApp for metadata on every message.
const TTL = 60_000;
const MAX_ENTRIES = 200;
const cache = new Map();

export async function getGroupMetadata(sock, jid, force = false) {
  const hit = cache.get(jid);
  if (!force && hit && Date.now() - hit.t < TTL) return hit.data;
  const data = await sock.groupMetadata(jid);
  cache.delete(jid);
  cache.set(jid, { data, t: Date.now() });
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value); // evict oldest
  return data;
}

export const invalidateGroup = (jid) => cache.delete(jid);

/** Passed to makeWASocket as cachedGroupMetadata. */
export const cachedGroupMetadata = async (jid) => cache.get(jid)?.data;
