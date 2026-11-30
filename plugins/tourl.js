import { downloadMediaMessage } from '@whiskeysockets/baileys';

// Helper 1: Upload to Catbox with User-Agent
async function uploadToCatbox(buffer, ext) {
    const formData = new FormData();
    formData.append('reqtype', 'fileupload');
    formData.append('fileToUpload', new Blob([buffer]), `file.${ext}`);

    const res = await fetch('https://catbox.moe/user/api.php', {
        method: 'POST',
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        },
        body: formData
    });

    if (!res.ok) throw new Error('Catbox failed');
    const text = await res.text();
    if (!text.startsWith('http')) throw new Error('Catbox invalid response');
    return text.trim();
}

// Helper 2: Fallback to 0x0.st
async function uploadTo0x0(buffer, ext) {
    const formData = new FormData();
    formData.append('file', new Blob([buffer]), `file.${ext}`);

    const res = await fetch('https://0x0.st', {
        method: 'POST',
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        body: formData
    });

    if (!res.ok) throw new Error('0x0.st failed');
    const text = await res.text();
    if (!text.startsWith('http')) throw new Error('0x0.st invalid response');
    return text.trim();
}

export default {
    name: 'tourl',
    category: 'Tools',
    description: 'Convert image or video to a direct link',
    aliases: ['geturl', 'upload', 'link'],
    usage: '.tourl (reply to image/video)',

    async run({ sock, msg, jid, quoted, reply }) {
        try {
            let target = null;
            let fileExt = 'png';

            const content = msg?.message;
            const inner = content?.ephemeralMessage?.message || content;

            if (inner?.imageMessage) {
                target = { key: msg.key, message: inner };
                fileExt = 'jpg';
            } else if (inner?.videoMessage) {
                target = { key: msg.key, message: inner };
                fileExt = 'mp4';
            } else if (quoted?.message) {
                let qMsg = quoted.message;
                if (qMsg.ephemeralMessage) qMsg = qMsg.ephemeralMessage.message;
                if (qMsg.viewOnceMessage) qMsg = qMsg.viewOnceMessage.message;

                if (qMsg?.imageMessage) {
                    target = { key: { remoteJid: jid, id: quoted.id, participant: quoted.participant }, message: qMsg };
                    fileExt = 'jpg';
                } else if (qMsg?.videoMessage) {
                    target = { key: { remoteJid: jid, id: quoted.id, participant: quoted.participant }, message: qMsg };
                    fileExt = 'mp4';
                }
            }

            if (!target) {
                return await reply('🔗 *Media to Link*\n\nReply to an *image* or *video* with `.tourl` to get a direct link.');
            }

            await reply('⏳ Uploading media to server...');

            const buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: console });
            if (!buffer?.length) throw new Error('Failed to download media.');

            let mediaUrl = '';

            // Try Catbox first
            try {
                mediaUrl = await uploadToCatbox(buffer, fileExt);
            } catch (catboxErr) {
                console.log('[tourl] Catbox failed, trying 0x0.st...');
                // Fallback to 0x0.st
                mediaUrl = await uploadTo0x0(buffer, fileExt);
            }

            if (!mediaUrl) throw new Error('All upload servers failed. Please try again.');

            await reply(`✅ *Upload Successful!*\n\n🔗 *Direct Link:*\n${mediaUrl}\n\n> Powered by 👑 HaSSaN BrOvHi 👑`);

        } catch (err) {
            console.error('ToURL error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
