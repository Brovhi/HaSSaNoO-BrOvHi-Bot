export default {
    name: 'morse',
    category: 'Tools',
    description: 'Translate text to morse code',
    async run({ reply, args }) {
        if (!args || args.length === 0) return await reply('⚠️ Example: .morse SOS');
        const text = args.join(' ').toUpperCase();
        const morseCode = {
            'A': '.-', 'B': '-...', 'C': '-.-.', 'D': '-..', 'E': '.', 'F': '..-.',
            'G': '--.', 'H': '....', 'I': '..', 'J': '.---', 'K': '-.-', 'L': '.-..',
            'M': '--', 'N': '-.', 'O': '---', 'P': '.--.', 'Q': '--.-', 'R': '.-.',
            'S': '...', 'T': '-', 'U': '..-', 'V': '...-', 'W': '.--', 'X': '-..-',
            'Y': '-.--', 'Z': '--..', '1': '.----', '2': '..---', '3': '...--',
            '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..',
            '9': '----.', '0': '-----', ' ': '/'
        };
        const translated = text.split('').map(char => morseCode[char] || char).join(' ');
        await reply(`📡 *Morse Code:*\n${translated}`);
    }
};
