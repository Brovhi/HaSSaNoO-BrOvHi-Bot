import { formatUptime } from '../lib/utils.js';

export default {
  name: 'alive',
  category: 'General',
  description: 'Check if the bot is running',

  async run({ m, msg, sock, reply, config }) {
    const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

    const caption = 
      `╭━━━〔 🤖 *${config.botName}* 〕━━━╮\n` +
      `┃ ✨ I am alive and running!\n` +
      `┃ ⏱️ Uptime: ${formatUptime(process.uptime())}\n` +
      `┃ 💾 Memory: ${mem} MB\n` +
      `┃ 🔰 Prefix: ${config.prefix}\n` +
      `┃ 👑 Owner: ${config.ownerName}\n` +
      `╰━━━━━━━━━━━━━━━━━━━━╯`;

    // 👇 Aapka Cloudinary Image URL
    const imageUrl = 'https://res.cloudinary.com/dtz0urit6/image/upload/q_auto:best,f_jpg/cloudinary-tools-uploads/ggvi20mjk7ffyq8gwr2i'; 
    
    // 👇 Audio URL
    const audioUrl = 'https://files.catbox.moe/bo5yvg.mp3'; 

    try {
      if (sock && msg) {
        // 1. Picture ke sath Text bhejein
        await sock.sendMessage(m.chat || m.from, { 
            image: { url: imageUrl }, 
            caption: caption 
        }, { quoted: msg });

        // 2. Phir Audio bhejein
        await sock.sendMessage(m.chat || m.from, { 
            audio: { url: audioUrl }, 
            mimetype: 'audio/mp4', 
            ptt: false 
        }, { quoted: msg });
      } else {
        await reply(caption);
      }
    } catch (err) {
      console.error('Alive Media Error:', err);
      await reply(caption); 
    }
  },
};
