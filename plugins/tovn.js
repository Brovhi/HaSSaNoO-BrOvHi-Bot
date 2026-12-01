import { downloadMediaMessage } from '@whiskeysockets/baileys';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import fs from 'fs';
import path from 'path';
import os from 'os';

ffmpeg.setFfmpegPath(ffmpegPath);

export default {
    name: 'tovn',
    category: 'Tools',
    description: 'Convert audio to voice note',
    aliases: ['tovoicenote'],
    usage: '.tovn (reply to audio)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            if (!quoted?.message) return await reply('🎙️ Reply to an *audio* file with `.tovn`');
            
            let qMsg = quoted.message;
            if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
            if (!qMsg?.audioMessage) return await reply('❌ The replied message must be an audio.');

            await reply('⏳ Converting to voice note...');

            const buffer = await downloadMediaMessage(
                { key: { remoteJid: jid, id: quoted.id, participant: quoted.participant }, message: qMsg }, 
                'buffer', {}, { logger: console }
            );

            const tmpIn = path.join(os.tmpdir(), `aud_in_${Date.now()}.mp3`);
            const tmpOut = path.join(os.tmpdir(), `aud_out_${Date.now()}.ogg`);
            await fs.promises.writeFile(tmpIn, buffer);

            await new Promise((resolve, reject) => {
                ffmpeg(tmpIn)
                    .toFormat('ogg')
                    .audioCodec('libopus')
                    .on('end', resolve)
                    .on('error', reject)
                    .save(tmpOut);
            });

            const vnBuffer = await fs.promises.readFile(tmpOut);

            await sock.sendMessage(jid, { 
                audio: vnBuffer, 
                mimetype: 'audio/ogg; codecs=opus', 
                ptt: true // true = voice note
            }, { quoted: msg });

            await fs.promises.unlink(tmpIn).catch(() => {});
            await fs.promises.unlink(tmpOut).catch(() => {});

        } catch (err) {
            console.error('ToVN error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
