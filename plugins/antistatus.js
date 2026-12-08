export default {
  name: 'antistatus',

  async run(ctx) {
    return ctx.reply('🛡️ AntiStatus is active. Normal members cannot use group-wide mentions. Admins are exempt.');
  },

  async onMessage(sock, msg, content) {
    try {
      const jid = msg.key?.remoteJid;
      const sender = msg.key?.participant;

      if (!jid?.endsWith('@g.us') || !sender || msg.key?.fromMe) return;

      const metadata = await sock.groupMetadata(jid);
      const participants = metadata.participants || [];
      const member = participants.find(p => (p.id || p.jid) === sender);

      if (!member || member.admin) return;

      const text = String(content || '');
      const context =
        msg.message?.extendedTextMessage?.contextInfo ||
        msg.message?.imageMessage?.contextInfo ||
        msg.message?.videoMessage?.contextInfo ||
        {};

      const mentions = context.mentionedJid || [];
      const groupMentions = context.groupMentions || [];

      const isGroupMention =
        /(^|\s)@(everyone|all)\b/i.test(text) ||
        groupMentions.length > 0 ||
        (participants.length >= 3 &&
          mentions.length >= participants.length - 1);

      if (!isGroupMention) return;

      await sock.sendMessage(jid, { delete: msg.key });
      await sock.sendMessage(jid, {
        text: `⚠️ @${sender.split('@')[0]}, group-wide mentions are not allowed.`,
        mentions: [sender]
      });
    } catch (err) {
      console.error('[ANTISTATUS]', err);
    }
  }
};
      
