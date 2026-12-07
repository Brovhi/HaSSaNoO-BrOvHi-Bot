import db from '../lib/db.js';

const SETTINGS_KEY = 'antinsfw';

// 🚫 Banned Domains List
const bannedDomains = [
    'pornhub.com', 'xvideos.com', 'xnxx.com', 'xhamster.com', 
    'onlyfans.com', 'redtube.com', 'youporn.com', 'brazzers.com',
    'rule34.xxx', 'hentai', 'nhentai.net', 'chaturbate.com',
    'sex.com', 'porn.com', 'xnxx', 'xvideo'
];

// 🚫 Banned Keywords (Captions ya text mein)
const bannedKeywords = [
    'porn', 'xxx', 'sex video', 'nude', 'naked', 'horny', 
    'fuck', 'bhosdi', 'chudai', 'lund', 'bobs', 'boobs', 'dick', 'pussy', 'anal', 'rape'
];

export default {
    name: 'antinsfw',
    category: 'Admin',
    description: 'Delete porn links, videos and NSFW text automatically',
    aliases: ['antiporn', 'nsfw'],
    usage: '.antinsfw on/off/status',
    group: true,
    admin: true,

    // 1. Command Handler (ON/OFF)
    async run({ sock, msg, jid, args, reply }) {
        try {
            const action = args[0]?.toLowerCase();
            const groupData = db.getGroup(`${SETTINGS_KEY}:${jid}`) || { enabled: false };

            if (!action || action === 'status') {
                const status = groupData.enabled ? '🟢 ON' : '🔴 OFF';
                return await reply(`🛡️ *Anti-NSFW Status*\n\nCurrent Status: *${status}*\n\n_Use .antinsfw on/off to change._`);
            }

            if (action === 'on') {
                if (groupData.enabled) return await reply('ℹ️ Anti-NSFW is already *ON*.');
                db.setGroup(`${SETTINGS_KEY}:${jid}`, { enabled: true });
                return await reply('✅ *Anti-NSFW Enabled!*\n\nAb koi bhi porn link ya ganda caption bhejega toh usko warn karke message delete kar diya jayega.');
            }

            if (action === 'off') {
                if (!groupData.enabled) return await reply('ℹ️ Anti-NSFW is already *OFF*.');
                db.setGroup(`${SETTINGS_KEY}:${jid}`, { enabled: false });
                return await reply('❌ *Anti-NSFW Disabled!*');
            }

            return await reply('❌ *Usage:* `.antinsfw on` | `.antinsfw off` | `.antinsfw status`');

        } catch (err) {
            console.error('AntiNSFW Command Error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    },

    // 2. Message Handler (Checks every message)
    async before(ctx) {
        const { sock, msg, jid, body, sender, isGroup, isAdmin, isOwner, prefix } = ctx;

        // Ignore if not a group or empty message
        if (!isGroup || !body) return false;

        // Ignore bot's own messages and commands
        if (msg.key.fromMe || body.startsWith(prefix)) return false;

        // Check if enabled for this group
        const groupData = db.getGroup(`${SETTINGS_KEY}:${jid}`);
        if (!groupData || !groupData.enabled) return false;

        // Ignore admins and owner
        if (isAdmin || isOwner) return false;

        const textToCheck = body.toLowerCase();

        // Check 1: Is there a banned domain in the text?
        const hasBannedLink = bannedDomains.some(domain => textToCheck.includes(domain));

        // Check 2: Are there banned keywords? (Use word boundaries to prevent false positives)
        const hasBannedKeyword = bannedKeywords.some(keyword => {
            const regex = new RegExp(`\\b${keyword}\\b`, 'i');
            return regex.test(textToCheck);
        });

        if (hasBannedLink || hasBannedKeyword) {
            try {
                // 1. Delete the message
                await sock.sendMessage(jid, { delete: msg.key });

                // 2. Warn the user
                await sock.sendMessage(jid, { 
                    text: `🚫 *NSFW Content Detected!*\n\n@${sender.split('@')[0]}, ganda content bhejna mana hai. Aapka message delete kar diya gaya hai.\n\n_Agar dobara bheja, toh group se kick kar diya jayega._`,
                    mentions: [sender]
                }, { quoted: msg });

                // (Optional) Agar aap direct KICK karna chahte hain toh neeche wali line ka comment hata dein:
                // await sock.groupParticipantsUpdate(jid, [sender], 'remove');

            } catch (error) {
                console.error('AntiNSFW Action Error:', error);
            }

            return true; // Message delete ho gaya, aage process mat karo
        }

        return false;
    }
};
