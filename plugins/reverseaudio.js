import { downloadMediaMessage } from '@whiskeysockets/baileys';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import fs from 'fs';
import path from 'path';
import os from 'os';

ffmpeg.setFfmpegPath(ffmpegPath);

export default {
    name: 'reverseaudio',
    category: 'Tools',
    description: 'Reverse an audio file',
    aliases: ['revaudio', 'backwards'],
    usage: '.reverseaudio (reply to audio)',
    async run({ sock, msg, jid, quoted, reply }) {
        try {
            if (!quoted?.message) return await reply('🎸 Reply to an *audio/voice note* with `.reverseaudio`');
            
            let qMsg = quoted.message;
            if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
            if (!qMsg?.audioMessage) return await reply('❌ Must be an audio file.');

            await reply('⏳ Reversing audio...');

            const target = { key: { remoteJid: jid, id: quoted.id, participant: quoted.participant }, message: qMsg };
            const buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });

            const tmpIn = path.join(os.tmpdir(), `in_${Date.now()}.mp3`);
            const tmpOut = path.join(os.tmpdir(), `out_${Date.now()}.mp3`);
            await fs.promises.writeFile(tmpIn, buffer);

            await new Promise((resolve, reject) => {
                ffmpeg(tmpIn)
                    .audioFilters('areverse')
                    .save(tmpOut)
                    .on('end', resolve)
                    .on('error', reject);
            });

            const newBuffer = await fs.promises.readFile(tmpOut);

            await sock.sendMessage(jid, { 
                audio: newBuffer, 
                mimetype: 'audio/mpeg', 
                ptt: false 
            }, { quoted: msg });

            await fs.promises.unlink(tmpIn).catch(() => {});
            await fs.promises.unlink(tmpOut).catch(() => {});
        } catch (err) {
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
