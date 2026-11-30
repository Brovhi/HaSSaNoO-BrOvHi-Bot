// .support — sends the support group, channel and owner contacts.
// Edit the details below any time.
const GROUP = 'https://chat.whatsapp.com/ExiHRMjXXiTBZkxSqUmoD1?s=cl&p=a&iam=2';
const CHANNEL = 'https://whatsapp.com/channel/0029VbDzdnr8V0thXcaPC53e';

const CONTACTS = [
  { name: 'HaSSaN BrOvHi', title: 'Owner / Help', number: '923373730931' },
  { name: 'Killer boy the legend', title: 'Support', number: '923115535370' },
];

const vcard = (c) =>
  [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${c.name}`,
    `TEL;type=CELL;type=VOICE;waid=${c.number}:+${c.number}`,
    'END:VCARD',
  ].join('\n');

export default {
  name: 'support',
  aliases: ['group', 'channel', 'contact'],
  category: 'General',
  description: 'Support group, channel and owner contacts',
  usage: '.support',

  async run(ctx) {
    const { sock, jid, msg, config, reply } = ctx;

    const people = CONTACTS.map(
      (c) => `│ 👤 *${c.name}*\n│ 📞 +${c.number}\n│ 💬 wa.me/${c.number}`,
    ).join('\n│\n');

    await reply(
      `╔════════════════════╗\n` +
        `   🆘 *SUPPORT* 🆘\n` +
        `╚════════════════════╝\n\n` +
        `╭─❖ 👥 *SUPPORT GROUP* ❖\n` +
        `│ ${GROUP}\n` +
        `╰──────────────❖\n\n` +
        `╭─❖ 📢 *CHANNEL* ❖\n` +
        `│ ${CHANNEL}\n` +
        `╰──────────────❖\n\n` +
        `╭─❖ 👑 *OWNER & HELP* ❖\n${people}\n` +
        `╰──────────────❖\n\n` +
        `_Powered by ${config.botName}_`,
    );

    // Tap-to-save contact cards
    await sock.sendMessage(
      jid,
      {
        contacts: {
          displayName: config.ownerName,
          contacts: CONTACTS.map((c) => ({ vcard: vcard(c) })),
        },
      },
      { quoted: msg },
    );
  },
};
