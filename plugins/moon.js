export default {
    name: 'moon', category: 'Tools', aliases: ['chand'], usage: '.moon',
    async run({ reply }) {
        const unix = Math.floor(Date.now() / 1000);
        const res = await fetch(`https://api.farmsense.net/v1/moonphases/?d=${unix}`);
        const json = await res.json();
        const phase = json[0].Phase, age = json[0]["Age"];
        reply(`🌙 *Current Moon Phase*\n\n🌕 *Phase:* ${phase}\n📅 *Moon Age:* ${age} days`);
    }
};
