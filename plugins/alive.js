import { formatUptime } from '../lib/utils.js';

export default {
  name: 'alive',
  category: 'General',
  description: 'Check if the bot is running',

  // 👇 Maine yahan 'm' aur 'sock' add kiye hain taake media bhej sakein
  async run({ m, sock, reply, config }) {
    const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

    const caption = 
      `╭━━━〔 🤖 *${config.botName}* 〕━━━╮\n` +
      `┃ ✨ I am alive and running!\n` +
      `┃ ⏱️ Uptime: ${formatUptime(process.uptime())}\n` +
      `┃ 💾 Memory: ${mem} MB\n` +
      `┃ 🔰 Prefix: ${config.prefix}\n` +
      `┃ 👑 Owner: ${config.ownerName}\n` +
      `╰━━━━━━━━━━━━━━━━━━━━╯`;

    const imageUrl = 'https://i.ibb.co/s9RGhV4j/6a46ba9690b9.jpg'; // 👈 Aapki Menu Pic
    const audioUrl = 'https://files.catbox.moe/bo5yvg.mp3'; // 👈 Alive Audio URL

    try {
      // 🖼️ 1. Pehle Picture ke sath Text bhejein
      if (sock && m) {
        await sock.sendMessage(m.chat, { 
            image: { url: imageUrl }, 
            caption: caption 
        }, { quoted: m });

        // 🎙️ 2. Phir Voice Note bhejein
        await sock.sendMessage(m.chat, { 
            audio: { url: audioUrl }, 
            mimetype: 'audio/mp4', 
            ptt: false // Agar voice note (mic icon) chahiye toh isko true kar dein
        }, { quoted: m });
      } else {
        // Agar kisi wajah se sock/m available na hon toh sirf text bhej de
        await reply(caption);
      }
    } catch (err) {
      console.error('Alive Media Error:', err);
      await reply(caption); // Agar media fail ho jaye toh text toh chala jaye
    }
  },
};
