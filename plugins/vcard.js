export default {
    name: 'vcard',
    category: 'Tools',
    description: 'Generate a WhatsApp contact card for a number',
    aliases: ['contact'],
    usage: '.vcard <name> | <number>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const text = args.join(' ');
            
            if (!text || !text.includes('|')) {
                return await reply('📇 *Contact Generator*\n\n*Usage:* `.vcard Name | 923xxxxxxxxx`\n*Example:* `.vcard Hassan Brovhi | 923001234567`');
            }

            const [name, number] = text.split('|').map(t => t.trim());

            if (!number || number.length < 10) {
                return await reply('❌ Please provide a valid phone number with country code.');
            }

            // Clean the number
            const cleanNumber = number.replace(/[^0-9]/g, '');
            const jidNumber = `${cleanNumber}@s.whatsapp.net`;

            // Send as contact
            await sock.sendMessage(jid, {
                contacts: {
                    displayName: name,
                    contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nTEL;type=CELL;type=VOICE;waid=${cleanNumber}:+${cleanNumber}\nEND:VCARD` }]
                }
            }, { quoted: msg });

        } catch (err) {
            console.error('Vcard error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
