export default {
  name: 'owner',
  aliases: ['creator'],
  category: 'General',
  description: 'Send the owner contact card',
  async run({ sock, jid, msg, config }) {
    const number = String(config.ownerNumber).replace(/\D/g, '');
    const vcard = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${config.ownerName}`,
      `ORG:${config.botName};`,
      `TEL;type=CELL;type=VOICE;waid=${number}:+${number}`,
      'END:VCARD',
    ].join('\n');

    await sock.sendMessage(
      jid,
      { contacts: { displayName: config.ownerName, contacts: [{ vcard }] } },
      { quoted: msg },
    );
  },
};
