export default {
    name: 'crypto',
    category: 'Tools',
    description: 'Check live cryptocurrency prices',
    aliases: ['btc', 'price'],
    usage: '.crypto <coin_id> (e.g., bitcoin, ethereum, dogecoin)',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const coin = args[0]?.toLowerCase() || 'bitcoin';
            
            await reply(`⏳ Fetching ${coin} price...`);

            // CoinGecko API (Free, No Key)
            const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${coin}&vs_currencies=usd,eur,pkr&include_24hr_change=true`);
            const json = await res.json();

            if (!json[coin]) throw new Error('Coin not found. Try "bitcoin", "ethereum", or "dogecoin".');

            const data = json[coin];
            const change = data.usd_24h_change ? data.usd_24h_change.toFixed(2) : 0;
            const emoji = change >= 0 ? '📈 🟢' : '📉 🔴';

            const caption = 
                `🪙 *${coin.toUpperCase()} Live Price*\n\n` +
                `🇺🇸 *USD:* $${data.usd.toLocaleString()}\n` +
                `🇪🇺 *EUR:* €${data.eur.toLocaleString()}\n` +
                `🇵🇰 *PKR:* Rs ${data.pkr.toLocaleString()}\n\n` +
                `${emoji} *24h Change:* ${change}%\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await reply(caption);
        } catch (err) {
            console.error('Crypto error:', err);
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
