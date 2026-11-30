const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { Sticker, StickerTypes } = require('wa-sticker-formatter');

const PACK_NAME = 'MyBot';
const AUTHOR = 'Bot';

// Unwrap WhatsApp's nested message wrappers
function unwrap(m) {
  if (!m) return m;
  if (m.ephemeralMessage) return unwrap(m.ephemeralMessage.message);
  if (m.viewOnceMessage) return unwrap(m.viewOnceMessage.message);
  if (m.viewOnceMessageV2) return unwrap(m.viewOnceMessageV2.message);
  if (m.documentWithCaptionMessage) return unwrap(m.documentWithCaptionMessage.message);
  return m;
}

// Get image (direct or quoted)
function getImageMessage(msg) {
  const m = msg.message;
  if (!m) return null;
  if (m.imageMessage) return msg;

  const quotedRaw = m.extendedTextMessage?.contextInfo?.quotedMessage;
  if (quotedRaw) {
    const quoted = unwrap(quotedRaw);
    if (quoted.imageMessage) return { ...msg, message: quoted };
  }
  return null;
}

// Extract command from text/caption
function getCommand(msg) {
  const m = msg.message;
  const text =
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.imageMessage?.caption ||
    m?.videoMessage?.caption ||
    '';
  return text.trim().toLowerCase().split(/\s+/)[0]?.replace(/^[!/#.]/, '') || '';
}

module.exports = {
  name: 'sticker',
  commands: ['sticker', 's', 'stiker'],

  async run(sock, msg) {
    const from = msg.key.remoteJid;
    const cmd = getCommand(msg);

    if (!['sticker', 's', 'stiker'].includes(cmd)) return;

    try {
      const imageMsg = getImageMessage(msg);

      if (!imageMsg) {
        return sock.sendMessage(
          from,
          { text: '❌ Reply to an image with *!sticker*' },
          { quoted: msg }
        );
      }

      const buffer = await downloadMediaMessage(
        imageMsg,
        'buffer',
        {},
        { logger: console }
      );

      if (!buffer || buffer.length === 0) {
        throw new Error('Could not download image.');
      }

      const sticker = await new Sticker(buffer)
        .setPack(PACK_NAME)
        .setAuthor(AUTHOR)
        .setType(StickerTypes.FULL)
        .setQuality(80)
        .toBuffer();

      await sock.sendMessage(from, { sticker }, { quoted: msg });
    } catch (err) {
      console.error('[sticker]', err);
      await sock.sendMessage(
        from,
        { text: `⚠️ Failed: ${err.message}` },
        { quoted: msg }
      );
    }
  },
};
