export default {
    name: 'meal',
    category: 'Fun',
    description: 'Get a random food recipe',
    aliases: ['food', 'recipe'],
    usage: '.meal',
    async run({ sock, msg, jid, reply }) {
        try {
            await reply('🍲 Finding a delicious recipe...');
            
            const res = await fetch('https://www.themealdb.com/api/json/v1/1/random.php');
            const json = await res.json();

            if (!json.meals || json.meals.length === 0) throw new Error('Recipe API failed.');

            const meal = json.meals[0];
            // Instructions ko chhota karein taake message lamba na ho
            const instructions = meal.strInstructions.substring(0, 500);

            const caption = 
                `🍲 *Random Food Recipe*\n\n` +
                `🍽️ *Dish:* ${meal.strMeal}\n` +
                `🌍 *Cuisine:* ${meal.strArea}\n` +
                `📂 *Category:* ${meal.strCategory}\n\n` +
                `📝 *Instructions:*\n${instructions}...\n\n` +
                `🔗 *Full Recipe:* ${meal.strSource || meal.strYoutube || 'N/A'}\n\n` +
                `> ᴘᴏᴡᴇʀᴇᴅ ʙʏ 👑 HaSSaN BrOvHi 👑`;

            await sock.sendMessage(jid, { image: { url: meal.strMealThumb }, caption }, { quoted: msg });
        } catch (err) {
            await reply(`❌ *Error:* ${err.message}`);
        }
    }
};
