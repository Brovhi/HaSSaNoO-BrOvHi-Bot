const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { Sticker, StickerTypes } = require('wa-sticker-formatter');

const PACK_NAME = 'MyBot';
const AUTHOR = 'Bot';

/**
 * Get image from message or quoted message
 */
function getImageMessage(msg) {
  const m = msg.message;
  if (!m) return null;

  if (m.imageMessage) return m;

  const quoted = m.extendedTextMessage?.contextInfo?.quotedMessage;
  if (quoted?.imageMessage) {
    return { ...msg, message: quoted };
  }

  return null;
}

/**
 * Get command text
 */
function getCommand(msg) {
  const m = msg.message;
  const text =
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.imageMessage?.caption ||
    '';
  return text.trim().toLowerCase().split(/\s+/)[0]?.replace(/^[!/#.]/, '') || '';
}

module.exports = {
  name: 'sticker',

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

      // Download image
      const buffer = await downloadMediaMessage(imageMsg, 'buffer', {}, { logger: console });

      // Convert to sticker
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
