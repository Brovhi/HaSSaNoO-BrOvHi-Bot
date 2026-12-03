import axios from 'axios';

const API = 'https://api.jamendo.com/v3.0/tracks/';
const LOGO = 'https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg';

function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default {
    name: 'play',
    category: 'Downloader',
    description: 'HaSSaN BrOvHi Music Player',
    aliases: ['song', 'mp3', 'yta'],
    usage: '.play <song name>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args?.join(' ').trim();
            const clientId = process.env.JAMENDO_CLIENT_ID;

            if (!query) {
                return reply('🎵 Usage: .play <song name>');
            }

            if (!clientId) {
                return reply('❌ Jamendo Client ID missing!');
            }

            const search = await axios.get(API, {
                params: {
                    client_id: clientId,
                    format: 'json',
                    search: query,
                    limit: 10,
                    audioformat: 'mp31',
                    audiodlformat: 'mp31',
                    prolicensing: 1
                },
                timeout: 20000
            });

            if (search.data.headers?.status !== 'success') {
                throw new Error('Jamendo search failed.');
            }

            const track = (search.data.results || []).find(item =>
                item.audiodownload_allowed === true &&
                typeof item.audiodownload === 'string' &&
                item.audiodownload.startsWith('https://')
            );

            if (!track) {
                return reply('❌ No eligible downloadable song found.');
            }

            const audioResponse = await axios.get(track.audiodownload, {
                responseType: 'arraybuffer',
                timeout: 60000,
                maxContentLength: 16 * 1024 * 1024
            });

            const audio = Buffer.from(audioResponse.data);

            if (!audio.length || audio.length > 16 * 1024 * 1024) {
                throw new Error('Invalid or oversized audio file.');
            }

            const title = track.name || 'Unknown Song';
            const artist = track.artist_name || 'Unknown Artist';

            const caption =
                `╭━━〔 🎧 AUDIO DOWNLOADER 〕━━╮\n\n` +
                `🎵 *Someone requested:* ${query}\n\n` +
                `◉ *Title:* ${title}\n` +
                `◉ *Duration:* ${formatDuration(Number(track.duration) || 0)}\n` +
                `◉ *Author:* ${artist}\n` +
                `◉ *Status:* Downloaded ✅\n\n` +
                `⬇️ Your song is downloaded by HaSSaN BrOvHi\n\n` +
                `🔗 *Source:* ${track.shareurl || track.shorturl || 'Jamendo'}\n` +
                `📜 *Licence:* ${track.license_ccurl || 'See track licence'}\n\n` +
                `╰━━〔 POWERED BY HaSSaN BrOvHi 〕━━╯`;

            // Send your custom bot logo as the thumbnail.
            const logoResponse = await axios.get(LOGO, {
                responseType: 'arraybuffer',
                timeout: 20000,
                maxContentLength: 5 * 1024 * 1024
            });

            await sock.sendMessage(jid, {
                image: Buffer.from(logoResponse.data),
                caption
            }, { quoted: msg });

            // Send the actual audio after the logo card.
            await sock.sendMessage(jid, {
                audio,
                mimetype: 'audio/mpeg',
                fileName: `${title.replace(/[\\/:*?"<>|]/g, '_')}.mp3`,
                ptt: false
            }, { quoted: msg });

        } catch (error) {
            console.error('PLAY ERROR:', error);

            await reply(
                `❌ Failed to play!\nReason: ${
                    error.response?.data?.headers?.error_message ||
                    error.message
                }`
            );
        }
    }
};
