export default {
    name: 'carbon',
    category: 'Tools',
    description: 'Convert code into a beautiful image',
    aliases: ['codeimg'],
    usage: '.carbon <your_code>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const code = args.join(' ');
            if (!code) return await reply('💻 *Code to Image*\n\n*Usage:* `.carbon console.log("Hello World")`');

            await reply('🎨 Generating code image...');

            // Carbonara API (Free, No Key)
            const res = await fetch('https://carbonara.solopov.dev/api/capture', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: code,
                    backgroundColor: "#1F816D", // Thoda greenish theme
                    theme: "dracula"
                })
            });

            if (!res.ok) throw new Error('Code image server is down.');
            
            const buffer = Buffer.from(await res.arrayBuffer());

            await sock.sendMessage(jid, { 
                image: buffer, 
                caption: `💻 *Code Captured*\n\n> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑` 
            }, { quoted: msg });

        } catch (err) {
            console.error('Carbon error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
