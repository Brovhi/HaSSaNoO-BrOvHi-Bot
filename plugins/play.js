import axios from 'axios';

const API = 'https://api.jamendo.com/v3.0/tracks/';
const LOGO = 'https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg';

function normalize(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ');
}

function matchScore(query, title) {
    const q = normalize(query).split(' ').filter(Boolean);
    const t = normalize(title).split(' ').filter(Boolean);

    if (!q.length || !t.length) return 0;

    const matched = q.filter(word => t.includes(word)).length;

    return matched / q.length;
}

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

            const params = {
                client_id: clientId,
                format: 'json',
                limit: 50,
                audioformat: 'mp31',
                audiodlformat: 'mp31',
                prolicensing: 1
            };

            // First search track titles specifically.
            const exactSearch = await axios.get(API, {
                params: {
                    ...params,
                    namesearch: query
                },
                timeout: 20000
            });

            let tracks = exactSearch.data.results || [];

            // If title search finds nothing, try broad search.
            if (!tracks.length) {
                const broadSearch = await axios.get(API, {
                    params: {
                        ...params,
                        search: query
                    },
                    timeout: 20000
                });

                tracks = broadSearch.data.results || [];
            }

            if (!tracks.length) {
                return reply(
                    `❌ No Jamendo song found for: *${query}*\n\n` +
                    'Try the exact title or artist name.'
                );
            }

            // Only consider downloadable tracks.
            const eligible = tracks.filter(track =>
                track.audiodownload_allowed === true &&
                typeof track.audiodownload === 'string' &&
                track.audiodownload.startsWith('https://')
            );

            // Rank by title similarity, never just first result.
            const ranked = eligible
                .map(track => ({
                    track,
                    score: matchScore(query, track.name)
                }))
                .sort((a, b) => b.score - a.score);

            const best = ranked[0];

            // Reject unrelated or uncertain matches.
            if (!best || best.score < 0.85) {
                return reply(
                    `❌ No close title match found for: *${query}*\n\n` +
                    'I did not send a different song by mistake.\n' +
                    'Try the full song title.'
                );
            }

            const track = best.track;

            const audioResponse = await axios.get(
                track.audiodownload,
                {
                    responseType: 'arraybuffer',
                    timeout: 60000,
                    maxContentLength: 16 * 1024 * 1024
                }
            );

            const audio = Buffer.from(audioResponse.data);

            if (!audio.length || audio.length > 16 * 1024 * 1024) {
                throw new Error('Invalid or oversized audio file.');
            }

            const title = track.name || 'Unknown Song';
            const artist = track.artist_name || 'Unknown Artist';

            const caption =
                `╭━━〔 🎧 AUDIO DOWNLOADER 〕━━╮\n\n` +
                `🎵 *Requested:* ${query}\n` +
                `◉ *Title:* ${title}\n` +
                `◉ *Duration:* ${formatDuration(Number(track.duration) || 0)}\n` +
                `◉ *Author:* ${artist}\n` +
                `◉ *Status:* Downloaded ✅\n\n` +
                `⬇️ Downloaded by HaSSaN BrOvHi\n\n` +
                `🔗 *Source:* ${track.shareurl || 'Jamendo'}\n` +
                `📜 *Licence:* ${track.license_ccurl || 'See track licence'}\n\n` +
                `╰━━〔 POWERED BY HaSSaN BrOvHi 〕━━╯`;

            const logoResponse = await axios.get(LOGO, {
                responseType: 'arraybuffer',
                timeout: 20000,
                maxContentLength: 5 * 1024 * 1024
            });

            await sock.sendMessage(jid, {
                image: Buffer.from(logoResponse.data),
                caption
            }, { quoted: msg });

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
            
