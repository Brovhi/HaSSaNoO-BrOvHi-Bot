import { downloadMediaMessage } from '@whiskeysockets/baileys';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import fs from 'fs';
import path from 'path';
import os from 'os';

// 👇 This forces ffmpeg to use the bundled static binary
ffmpeg.setFfmpegPath(ffmpegPath);

export default {
    name: 'toaudio',
    category: 'Tools',
    description: 'Convert a video to an MP3 audio file',
    aliases: ['tomp3', 'extractaudio'],
    usage: '.toaudio (reply to a video)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            let target = null;

            const content = msg?.message;
            const inner = content?.ephemeralMessage?.message || content;

            // Check for direct video
            if (inner?.videoMessage) {
                target = { key: msg.key, message: inner };
            } 
            // Check for quoted video
            else if (quoted?.message) {
                let qMsg = quoted.message;
                if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
                if (qMsg.viewOnceMessage) qMsg = qMsg.viewOnceMessage.message;

                if (qMsg?.videoMessage) {
                    target = {
                        key: { remoteJid: jid, id: quoted.id, participant: quoted.participant },
                        message: qMsg,
                    };
                }
            }

            if (!target) {
                return await reply('❌ Reply to a *video* with `.toaudio`');
            }

            await reply('⏳ Extracting MP3 audio...');

            // 1. Download the video
            const buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            if (!buffer?.length) throw new Error('Failed to download video.');

            // 2. Setup temporary files
            const tmpIn = path.join(os.tmpdir(), `vid_in_${Date.now()}.mp4`);
            const tmpOut = path.join(os.tmpdir(), `aud_out_${Date.now()}.mp3`);
            await fs.promises.writeFile(tmpIn, buffer);

            // 3. Convert to MP3
            await new Promise((resolve, reject) => {
                ffmpeg(tmpIn)
                    .toFormat('mp3')
                    .audioCodec('libmp3lame')
                    .audioBitrate('128k')
                    .on('end', resolve)
                    .on('error', (err) => reject(new Error('FFmpeg failed: ' + err.message)))
                    .save(tmpOut);
            });

            // 4. Read the new MP3 file
            const audioBuffer = await fs.promises.readFile(tmpOut);

            // 5. Send as MP3 Document (Guarantees it sends as an MP3 file)
            await sock.sendMessage(
                jid,
                { 
                    document: audioBuffer, 
                    mimetype: 'audio/mpeg',
                    fileName: 'converted_audio.mp3',
                    caption: '🎵 *Converted to MP3*\n\n> Powered by 👑 HaSSaN BrOvHi 👑'
                },
                { quoted: msg }
            );

            // 6. Clean up temp files
            await fs.promises.unlink(tmpIn).catch(() => {});
            await fs.promises.unlink(tmpOut).catch(() => {});

        } catch (err) {
            console.error('toaudio error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
