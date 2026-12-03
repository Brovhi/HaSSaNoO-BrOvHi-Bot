import os from 'os';
import axios from 'axios';

const OWNER_NAME = '👑 HaSSaN BrOvHi 👑';
const BOT_NAME = 'HaSSaN BrOvHi MD';
const USER_PIC = 'https://i.ibb.co/TDrG2TgP/ERFAN-MD.jpg'; 
const AUDIO_URL = 'https://files.catbox.moe/bo5yvg.mp3'; 

const quotes = [
    "Zinda hoon main, tum batao kaun ho? 🤨",
    "System online hai, boss. Kya hukum hai? 😎",
    "Alive and kicking! 🔥",
    "Main woh hoon jo kabhi rukta nahi. 🖤",
    "HaSSaN BrOvHi ka bot, hamesha tayyar. 👑",
    "Zinda hoon, par tumhari shakal dekh kar marne ko ji chahta hai. 🤡"
];

export default {
    name: 'alive',
    category: 'General',
    description: 'Check if the bot is running',
    
    async run({ m, message, msg, sock, client, reply }) {
        try {
            const msgObj = m || message || msg;
            const clientObj = sock || client;
            const chatId = msgObj?.chat || msgObj?.from || msgObj?.key?.remoteJid;

            const uptime = process.uptime();
            const hours = Math.floor(uptime / 3600);
            const minutes = Math.floor((uptime % 3600) / 60);
            const seconds = Math.floor(uptime % 60);
            
            const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
            const totalMem = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
            const randQuote = quotes[Math.floor(Math.random() * quotes.length)];
            const prefix = global.prefix || '.';

            const caption = 
                `╭━━━〔 🤖 *${BOT_NAME}* 〕━━━╮\n` +
                `┃ ✨ I am alive and running!\n` +
                `┃ ⏱️ *Uptime:* ${hours}h ${minutes}m ${seconds}s\n` +
                `┃ 💾 *RAM:* ${mem} MB / ${totalMem} GB\n` +
                `┃ 🔰 *Prefix:* ${prefix}\n` +
                `┃ 👑 *Owner:* ${OWNER_NAME}\n` +
                `╰━━━━━━━━━━━━━━━━━━━━╯\n\n` +
                `_"${randQuote}"_\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`;

            // 1️⃣ Pehle Picture bhejein
            if (clientObj && chatId) {
                await clientObj.sendMessage(chatId, { 
                    image: { url: USER_PIC }, 
                    caption: caption 
                }, { quoted: msgObj });

                // 2️⃣ Audio ko Buffer mein download karein (Fix for Voice Note)
                try {
                    const audioRes = await axios.get(AUDIO_URL, { responseType: 'arraybuffer' });
                    const audioBuffer = Buffer.from(audioRes.data);

                    await clientObj.sendMessage(chatId, { 
                        audio: audioBuffer, 
                        mimetype: 'audio/mpeg', // MP3 ke liye yeh zaroori hai
                        ptt: true, // Voice note (mic icon) banayega
                        fileName: 'alive.mp3'
                    }, { quoted: msgObj });
                } catch (audioErr) {
                    console.log('Audio download failed:', audioErr.message);
                }

            } else {
                await reply(caption);
            }

        } catch (err) {
            console.error('Alive Error:', err);
            await reply(`❌ Error: ${err.message}\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${OWNER_NAME}`);
        }
    }
};
