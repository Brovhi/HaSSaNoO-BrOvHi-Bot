import axios from 'axios';

const JAMENDO_API = 'https://api.jamendo.com/v3.0/tracks/';

export default {
    name: 'play',
    category: 'Downloader',
    description: 'Search and play licensed Jamendo music',
    aliases: ['song', 'mp3', 'yta'],
    usage: '.play <song name>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args?.join(' ').trim();

            if (!query) {
                return await reply(
                    '🎵 *JAMENDO MUSIC PLAYER*\n\n' +
                    '*Usage:* .play song name\n' +
                    '*Example:* .play relaxing music'
                );
            }

            const clientId = process.env.JAMENDO_CLIENT_ID;

            if (!clientId) {
                return await reply(
                    '❌ JAMENDO_CLIENT_ID is missing from Heroku Config Vars.'
                );
            }

            await reply(`🔎 Searching Jamendo for: *${query}*`);

            // Search Jamendo's commercial licensing catalogue.
            const search = await axios.get(JAMENDO_API, {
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

            const data = search.data;

            if (data.headers?.status !== 'success') {
                throw new Error(
                    data.headers?.error_message || 'Jamendo search failed.'
                );
            }

            const tracks = data.results || [];

            // Only select tracks explicitly marked as downloadable.
            const track = tracks.find(item =>
                item.audiodownload_allowed === true &&
                typeof item.audiodownload === 'string' &&
                item.audiodownload.startsWith('https://')
            );

            if (!track) {
                return await reply(
                    '❌ No eligible downloadable tracks found.\n\n' +
                    'Try another song name.'
                );
            }

            await reply(
                `🎶 *Found:* ${track.name}\n` +
                `👤 *Artist:* ${track.artist_name}\n` +
                `⏳ *Duration:* ${track.duration} seconds\n\n` +
                '⬇️ Preparing audio...'
            );

            // Download only the track permitted by the API.
            const audioResponse = await axios.get(
                track.audiodownload,
                {
                    responseType: 'arraybuffer',
                    timeout: 60000,
                    maxContentLength: 16 * 1024 * 1024,
                    maxBodyLength: 16 * 1024 * 1024
                }
            );

            const audio = Buffer.from(audioResponse.data);

            if (!audio.length) {
                throw new Error('Downloaded audio is empty.');
            }

            if (audio.length > 16 * 1024 * 1024) {
                throw new Error('Audio exceeds WhatsApp file limit.');
            }

            // Include artist and source attribution.
            await reply(
                `📀 *${track.name}*\n` +
                `🎤 Artist: ${track.artist_name}\n` +
                `🔗 ${track.shareurl || track.shorturl || 'Jamendo'}\n` +
                `📜 Licence: ${track.license_ccurl || 'See Jamendo track page'}`
            );

            await sock.sendMessage(
                jid,
                {
                    audio,
                    mimetype: 'audio/mpeg',
                    fileName: `${track.name.replace(/[\\/:*?"<>|]/g, '_')}.mp3`,
                    ptt: false
                },
                { quoted: msg }
            );

        } catch (error) {
            console.error('JAMENDO PLAY ERROR:', error);

            await reply(
                '❌ *Failed to play music!*\n\n' +
                `Reason: ${error.response?.data?.headers?.error_message || error.message}`
            );
        }
    }
};
