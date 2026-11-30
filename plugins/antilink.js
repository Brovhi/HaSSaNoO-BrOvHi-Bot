import { parseToggle } from '../lib/utils.js';

// Matches WhatsApp group invite links
const LINK_RE = /chat\.whatsapp\.com\/[0-9A-Za-z]{20,26}/i;

export default {
  name: 'antilink',
  category: 'Admin',
  description: 'Auto-delete group links & kick (on/off)',
  usage: '.antilink on|off',
  group: true,
  admin: true,
  botAdmin: true,

  async run({ jid, args, reply, db }) {
    const state = parseToggle(args[0]);
    if (state === null) {
      const on = db.getGroup(jid).antilink;
      return reply(`🔗 Antilink is currently *${on ? 'ON' : 'OFF'}*.\nUsage: .antilink on|off`);
    }
    db.setGroup(jid, { antilink: state });
    await reply(`🔗 Antilink has been turned *${state ? 'ON ✅' : 'OFF ❌'}*.`);
  },

  // Runs on every group message (see handler.js)
  async before(ctx) {
    const { sock, jid, msg, body, isGroup, isAdmin, isBotAdmin, isOwner, sender, db } = ctx;
    if (!isGroup || !db.getGroup(jid).antilink) return false;
    if (isAdmin || isOwner || !isBotAdmin) return false; // never punish admins; can't act w/o admin
    if (!LINK_RE.test(body)) return false;

    await sock.sendMessage(jid, { delete: msg.key });                      // 1. delete message
    await sock.groupParticipantsUpdate(jid, [sender], 'remove');           // 2. kick sender
    await sock.sendMessage(jid, {
      text: `🚫 @${sender.split(/[:@]/)[0]} was removed for sending a group link.`,
      mentions: [sender],
    });
    return true; // stop further processing
  },
};
