export default {
  botName: 'HaSSaN BrOvHi MD',
  ownerName: 'HaSSaN BrOvHi',
  ownerNumber: process.env.OWNER_NUMBER || '923001234567',
  prefix: '.',
  sessionName: 'session',
  sessionId: process.env.SESSION_ID || '',
  pairingNumber: process.env.PAIRING_NUMBER || '',
  blockedNumbers: [],
  maxMessageAgeSec: 60,
  cooldownMs: 1500,
};
