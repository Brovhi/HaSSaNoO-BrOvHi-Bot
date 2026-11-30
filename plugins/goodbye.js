import { parseToggle, userOf } from '../lib/utils.js';
import db from '../lib/db.js';

export default {
  name: 'goodbye',
  category: 'Admin',
  description: 'Say goodbye to leavers (on/off)',
  usage: '.goodbye on|off',
  group: true,
  admin: true,

  async run({ jid, args, reply, db }) {
    const state = parseToggle(args[0]);
    if (state === null) {
      return reply(`👋 Goodbye is *${db.getGroup(jid).goodbye ? 'ON' : 'OFF'}*.\nUsage: .goodbye on|off`);
    }
    db.setGroup(jid, { goodbye: state });
    await reply(`👋 Goodbye messages turned *${state ? 'ON ✅' : 'OFF ❌'}*.`);
  },

  // Fires for both leaving and being kicked (both arrive as action === 'remove')
  async participantsUpdate(sock, { id, action, participants }) {
    if (action !== 'remove' || !db.getGroup(id).goodbye) return;

    const botUser = userOf(sock.user?.id);
    const members = participants.filter((p) => userOf(p) !== botUser);
    if (!members.length) return;

    const tags = members.map((p) => `@${userOf(p)}`).join(' ');
    await sock.sendMessage(id, {
      text: `👋 *Goodbye* ${tags}!\nWe'll miss you. Take care! 🌹`,
      mentions: members,
    });
  },
};
