import fs from 'fs';
import path from 'path';

const CONFIG_FILE = path.resolve('./config/prefix.json');

// 📂 Load / save prefix
function loadPrefix() {
    try {
        if (!fs.existsSync(CONFIG_FILE)) {
            fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
            fs.writeFileSync(CONFIG_FILE, JSON.stringify({ prefix: '.' }, null, 2));
            return '.';
        }
        const data = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
        return data.prefix ?? '.';
    } catch (e) {
        console.error('Prefix load error:', e.message);
        return '.';
    }
}

function savePrefix(prefix) {
    try {
        fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
        fs.writeFileSync(CONFIG_FILE, JSON.stringify({ prefix }, null, 2));
        return true;
    } catch (e) {
        console.error('Prefix save error:', e.message);
        return false;
    }
}

// 🔑 Export so your index.js can read it too
export function getPrefix() {
    return loadPrefix();
}

export default {
    name: 'prefix',
    category: 'Owner',
    description: 'Change the bot command prefix',
    aliases: ['setprefix', 'prefix'],
    usage: '.prefix <new> | .prefix reset',

    async run({ m, sock, reply, args, text }) {
        try {
            const current = loadPrefix();
            const input = (args || []).join(' ').trim();

            // 📋 Show current prefix
            if (!input) {
                return await reply(
                    `⚙️ *Prefix Settings*\n\n` +
                    `📌 Current prefix: *${current}*\n\n` +
                    `*Usage:*\n` +
                    `• \`.prefix <new>\` — change prefix\n` +
                    `• \`.prefix reset\` — back to \`.\`\n\n` +
                    `*Examples:*\n` +
                    `• \`.prefix !\` → commands become \`!ping\`\n` +
                    `• \`.prefix /\` → commands become \`/ping\`\n` +
                    `• \`.prefix none\` → no prefix (just \`ping\`)`
                );
            }

            // 🔄 Reset
            if (input.toLowerCase() === 'reset') {
                savePrefix('.');
                try { if (m.react) await m.react('✅'); } catch(e) {}
                return await reply(`✅ Prefix reset to *.*`);
            }

            // 🚫 Disable prefix ("none")
            if (input.toLowerCase() === 'none' || input.toLowerCase() === 'noprefix') {
                savePrefix('');
                try { if (m.react) await m.react('✅'); } catch(e) {}
                return await reply(`✅ Prefix disabled — commands work without any prefix.`);
            }

            // 🛑 Validate: must be short
            if (input.length > 3) {
                return await reply(`❌ Prefix must be 1–3 characters.\nExample: \`.prefix !\` or \`.prefix #!\``);
            }

            // 🚫 No spaces
            if (/\s/.test(input)) {
                return await reply(`❌ Prefix cannot contain spaces.`);
            }

            // 🛑 Prevent breaking the command itself
            if (input === current) {
                return await reply(`ℹ️ Prefix is already *${current}*`);
            }

            // 💾 Save
            if (!savePrefix(input)) {
                throw new Error('Failed to save prefix.');
            }

            try { if (m.react) await m.react('✅'); } catch(e) {}
            await reply(
                `✅ *Prefix updated!*\n\n` +
                `📌 Old: *${current || 'none'}*\n` +
                `📌 New: *${input}*\n\n` +
                `Try: \`${input}ping\``
            );

        } catch (err) {
            console.error('Prefix Error:', err);
            try { if (m.react) await m.react('❌'); } catch(e) {}
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
