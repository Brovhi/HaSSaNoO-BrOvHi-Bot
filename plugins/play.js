import axios from 'axios';

const API = 'https://api.jamendo.com/v3.0/tracks/';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Play permitted Jamendo music',
    aliases: ['song', 'mp3', 'yta'],
    usage: '.play <song name>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args?.join(' ').trim();

            if (!query) {
                return reply('🎵 Usage: .play <song name>');
            }

            const clientId = process.env.JAMENDO_CLIENT_ID;

            if (!clientId) {
                return reply('❌ Jamendo Client ID is missing!');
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

            const tracks = search.data.results || [];

            // Do not send tracks with non-commercial licences.
            const track = tracks.find(item => {
                const licence = (item.license_ccurl || '').toLowerCase();

                return item.audiodownload_allowed === true &&
                    typeof item.audiodownload === 'string' &&
                    item.audiodownload.startsWith('https://') &&
                    licence &&
                    !licence.includes('by-nc');
            });

            if (!track) {
                return reply(
                    '❌ No eligible downloadable track found.\n' +
                    'Try another song.'
                );
            }

            const response = await axios.get(track.audiodownload, {
                responseType: 'arraybuffer',
                timeout: 60000,
                maxContentLength: 16 * 1024 * 1024
            });

            const audio = Buffer.from(response.data);

            if (!audio.length || audio.length > 16 * 1024 * 1024) {
                throw new Error('Invalid audio file or file too large.');
            }

            const attribution =
                `🎵 ${track.name} — ${track.artist_name}\n` +
                `Source: ${track.shareurl || track.shorturl || 'Jamendo'}\n` +
                `Licence: ${track.license_ccurl}`;

            await sock.sendMessage(
                jid,
                {
                    text:
                        `🎵 Someone requested: *${query}*\n\n` +
                        `⬇️ Your song is downloading by HaSSaN BrOvHi...\n\n` +
                        attribution
                },
                { quoted: msg }
            );

            await sock.sendMessage(
                jid,
                {
                    audio,
                    mimetype: 'audio/mpeg',
                    fileName: 'HaSSaN_BrOvHi.mp3',
                    ptt: false
                },
                { quoted: msg }
            );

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
