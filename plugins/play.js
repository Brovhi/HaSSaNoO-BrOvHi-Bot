import axios from 'axios';

const API = 'https://api.jamendo.com/v3.0/tracks/';
const LOGO = 'https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg';

function normalize(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ');
}

function scoreTitle(query, title) {
    const q = normalize(query);
    const t = normalize(title);

    if (!q || !t) return 0;
    if (q === t) return 100;
    if (t.includes(q)) return 95;
    if (q.includes(t)) return 85;

    const words = q.split(' ');
    const titleWords = new Set(t.split(' '));
    const matched = words.filter(word => titleWords.has(word)).length;

    return (matched / words.length) * 80;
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
                return reply('❌ JAMENDO_CLIENT_ID is missing!');
            }

            const common = {
                client_id: clientId,
                format: 'json',
                limit: 50,
                audioformat: 'mp31',
                audiodlformat: 'mp31',
                prolicensing: 1
            };

            // Search titles and general catalogue simultaneously.
            const [titleResult, generalResult] = await Promise.all([
                axios.get(API, {
                    params: { ...common, namesearch: query },
                    timeout: 25000
                }),
                axios.get(API, {
                    params: { ...common, search: query },
                    timeout: 25000
                })
            ]);

            const titleTracks = titleResult.data.results || [];
            const generalTracks = generalResult.data.results || [];

            // Merge results and remove duplicates.
            const allTracks = [
                ...titleTracks,
                ...generalTracks
            ];

            const unique = [
                ...new Map(
                    allTracks.map(track => [track.id, track])
                ).values()
            ];

            // Rank by actual title match, not API result order.
            const ranked = unique
                .map(track => ({
                    track,
                    score: scoreTitle(query, track.name)
                }))
                .sort((a, b) => b.score - a.score);

            // Require a strong title match before sending audio.
            const best = ranked.find(item => item.score >= 85);

            if (!best) {
                const suggestions = ranked.slice(0, 5);

                if (!suggestions.length) {
                    return reply(
                        `❌ No Jamendo results for *${query}*.\n\n` +
                        'This song may not be in Jamendo catalogue.'
                    );
                }

                const list = suggestions.map((item, index) =>
                    `${index + 1}. ${item.track.name} — ${item.track.artist_name || 'Unknown artist'}`
                ).join('\n');

                return reply(
                    `🔎 I couldn't find an exact title match for *${query}*.\n\n` +
                    `Closest results:\n${list}\n\n` +
                    'These are suggestions, not confirmed matches.'
                );
            }

            const track = best.track;

            if (
                track.audiodownload_allowed !== true ||
                !track.audiodownload ||
                !track.audiodownload.startsWith('https://')
            ) {
                return reply(
                    '❌ This matching track is not available for download.'
                );
            }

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

            // Send branded card.
            const logoResponse = await axios.get(LOGO, {
                responseType: 'arraybuffer',
                timeout: 20000,
                maxContentLength: 5 * 1024 * 1024
            });

            await sock.sendMessage(jid, {
                image: Buffer.from(logoResponse.data),
                caption
            }, { quoted: msg });

            // Send audio.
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
