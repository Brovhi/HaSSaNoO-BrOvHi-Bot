import { jidDecode, normalizeMessageContent } from '@whiskeysockets/baileys';

/** "1234:5@s.whatsapp.net" -> "1234" (works for both PN and LID jids). */
export const userOf = (jid = '') =>
  jidDecode(jid)?.user ?? String(jid).split('@')[0].split(':')[0];

/** Unwraps ephemeral / view-once / edited wrappers. */
export const getContent = (message) => normalizeMessageContent(message) || {};

/** Extracts text from text, extended text, captions and button replies. */
export function extractText(c) {
  return (
    c.conversation ||
    c.extendedTextMessage?.text ||
    c.imageMessage?.caption ||
    c.videoMessage?.caption ||
    c.documentMessage?.caption ||
    c.buttonsResponseMessage?.selectedButtonId ||
    c.listResponseMessage?.singleSelectReply?.selectedRowId ||
    c.templateButtonReplyMessage?.selectedId ||
    ''
  );
}

/** Finds the contextInfo (quoted message, mentions…) of whichever message type this is. */
export function getContextInfo(c) {
  for (const v of Object.values(c)) {
    if (v && typeof v === 'object' && v.contextInfo) return v.contextInfo;
  }
  return null;
}

// Baileys v7 uses LIDs: a participant may have id (lid or pn), lid, phoneNumber.
const participantUsers = (p) =>
  [p.id, p.lid, p.phoneNumber, p.jid].filter(Boolean).map(userOf);

/** Finds a group participant matching ANY of the given jids (PN or LID). */
export function findParticipant(participants, jids) {
  const wanted = new Set(jids.filter(Boolean).map(userOf));
  return participants.find((p) => participantUsers(p).some((u) => wanted.has(u)));
}

export const isAdminParticipant = (p) => p?.admin === 'admin' || p?.admin === 'superadmin';

/** "on"/"off" -> true/false, anything else -> null */
export function parseToggle(arg = '') {
  const a = arg.toLowerCase();
  if (['on', 'enable', 'true', '1'].includes(a)) return true;
  if (['off', 'disable', 'false', '0'].includes(a)) return false;
  return null;
}

export function formatUptime(totalSec) {
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = Math.floor(totalSec % 60);
  return `${d}d ${h}h ${m}m ${s}s`;
}
