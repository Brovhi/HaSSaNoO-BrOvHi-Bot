import { formatUptime } from '../lib/utils.js';
import fs from 'fs';
import path from 'path';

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

    // 👇 Yahan humne direct GitHub wali file ka rasta diya hai
    const imagePath = path.join(process.cwd(), 'https://res.cloudinary.com/dtz0urit6/image/upload/q_auto:best,f_jpg/cloudinary-tools-uploads/ggvi20mjk7ffyq8gwr2i); 
    const audioUrl = 'https://files.catbox.moe/bo5yvg.mp3'; 

    try {
      if (sock && msg) {
        // Check karein ke picture mojood hai ya nahi
        if (fs.existsSync(imagePath)) {
            await sock.sendMessage(m.chat || m.from, { 
                image: fs.readFileSync(imagePath), 
                caption: caption 
            }, { quoted: msg });
        } else {
            // Agar picture na mile toh sirf text bhej de
            await sock.sendMessage(m.chat || m.from, { text: caption }, { quoted: msg });
        }

        // Phir Voice Note bhejein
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



https://files.catbox.moe/bo5yvg.mp3
