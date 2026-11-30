export default {
  name: 'delete',
  aliases: ['del'],
  category: 'Admin',
  description: 'Delete the replied message',
  usage: 'Reply to a message with .del',
  group: true,
  admin: true,
  botAdmin: true,
  async run({ sock, jid, quoted, reply, botUsers }) {
    if (!quoted) return reply('↩️ Reply to the message you want to delete.');

    const fromMe = !!quoted.participant && botUsers.has(quoted.participant.split(/[:@]/)[0]);
    await sock.sendMessage(jid, {
      delete: { remoteJid: jid, fromMe, id: quoted.id, participant: quoted.participant },
    });
  },
};
