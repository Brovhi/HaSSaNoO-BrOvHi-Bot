export default {
    name: 'sticker',
    category: 'General',
    description: 'Make sticker',
    
    async run({ m, msg, reply }) {
        try {
            const msgObj = m || msg;
            if (!msgObj.quoted) return await reply('⚠️ Reply to an image!');

            // Ṣirf image ko download karke webp mein bhej rahe hain (No extra library)
            const buffer = await msgObj.quoted.download();
            await reply({ sticker: buffer });
        } catch (err) {
            await reply(`❌ Error: ${err.message}`);
        }
    }
};
