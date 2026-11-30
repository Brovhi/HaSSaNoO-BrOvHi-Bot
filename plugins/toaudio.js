import { downloadMediaMessage } from '@whiskeysockets/baileys';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static'; // 👈 Add this import
import fs from 'fs';
import path from 'path';
import os from 'os';

// 👇 Tell fluent-ffmpeg to use the bundled static binary
ffmpeg.setFfmpegPath(ffmpegPath);

export default {
    name: 'toaudio',
    category: 'Tools',
    // ... rest of the plugin remains exactly the same ...
    async run({ sock, msg, jid, quoted, reply }) {
        // ... existing conversion logic ...
