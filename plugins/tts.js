import { EdgeTTS } from 'node-edge-tts';
import fs from 'fs';
import path from 'path';
import os from 'os';

export default {
    name: 'tts',
    category: 'Tools',
    description: 'Convert text to a voice note',
    aliases: ['say', 'voice'],
    usage: '.tts <text>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ');
            
            if (!text) {
                return await reply('🎙️ *Text to Speech*\n\n*Usage:* `.tts <text>`\n*Example:* `.tts Hello, welcome to my bot!`');
            }

            await reply('⏳ Generating voice note...');

            // Temporary file path
            const tmpFile = path.join(os.tmpdir(), `tts_${Date.now()}.mp3`);
            
            // Microsoft Edge TTS use karein (Free, No API Key)
            const tts = new EdgeTTS(text, 'en-US-AriaNeural', {
                rate: '+0%',
                volume: '+0%',
                pitch: '+0Hz'
            });
            
            await tts.ttsPromise(tmpFile);
            
            // Read the generated audio
            const buffer = await fs.promises.readFile(tmpFile);
            
            // Send as voice note
            await sock.sendMessage(
                jid, 
                { 
                    audio: buffer, 
                    mimetype: 'audio/mp4', 
                    ptt: true 
                }, 
                { quoted: msg }
            );

            // Cleanup
            await fs.promises.unlink(tmpFile).catch(() => {});

        } catch (err) {
            console.error('TTS error:', err);
            await reply(`❌ *Error:* Failed to generate voice.`);
        }
    }
};
