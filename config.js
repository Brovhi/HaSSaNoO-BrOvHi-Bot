// ─────────────────────────────────────────────
//  HaSSaN BrOvHi MD — Global configuration
// ─────────────────────────────────────────────
export default {
  botName: 'HaSSaN BrOvHi MD',
  ownerName: 'HaSSaN BrOvHi',

  // Owner number: digits only, with country code, no "+" (e.g. 923001234567).
  // Can also be set through the OWNER_NUMBER environment variable.
  ownerNumber: process.env.OWNER_NUMBER || '923001234567',

  prefix: '.',
  sessionName: 'session', // folder used by useMultiFileAuthState

  // Optional: set digits-only number to log in with a pairing code instead of a QR.
  pairingNumber: process.env.PAIRING_NUMBER || '',

  // Extra numbers to always ignore (digits only). The account's WhatsApp
  // block list is loaded automatically on top of this.
  blockedNumbers: [],

  // Ignore messages older than this (prevents replaying old messages after reconnect).
  maxMessageAgeSec: 60,

  // Per-user command cooldown (owner is exempt).
  cooldownMs: 1500,
};
