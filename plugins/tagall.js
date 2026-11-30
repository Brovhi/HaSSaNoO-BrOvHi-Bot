import { userOf } from '../lib/utils.js';

export default {
  name: 'tagall',
  aliases: ['everyone'],
  category: 'Admin',
  description: 'Mention all members',
  usage: '.tagall <message>',
  group: true,
  admin: true,
  botAdmin: true,
  async run({ reply, participants, text, pushName }) {
    const lines = participants.map((p) => `◦ @${userOf(p.id)}`).join('\n');
    await reply(
      `📢 *Attention everyone!*\n💬 ${text || 'No message provided'}\n👤 By: ${pushName || 'Admin'}\n\n${lines}`,
      { mentions: participants.map((p) => p.id) },
    );
  },
};
