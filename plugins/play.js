import axios from 'axios';

const API = 'https://api.jamendo.com/v3.0/tracks/';
const LOGO = 'https://i.ibb.co/YFmK0nbk/ERFAN-MD.jpg';

function normalize(value = '') {
    return String(value).toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function score(query, track) {
    const q = normalize(query);
    const title = normalize(track.name);
    const artist = normalize(track.artist_name);
    const combined = `${title} ${artist}`;

    if (q === title) return 100;
    if (q === combined) return 100;
    if (combined.includes(q)) return 95;

    const words = q.split(' ');
    const matched = words.filter(w =>
        title.split(' ').includes(w) ||
        artist.split(' ').includes(w)
    ).length;

    return words.length ? matched / words.length * 90 : 0;
}

function duration(seconds) {
    const n = Number(seconds) || 0;
    return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}

export default {
    name: 'play',
    category: 'Downloader',
    description: 'HaSSaN BrOvHi Music Player',
    aliases: ['song', 'mp3', 'yta'],
    usage: '.play <song or artist>',

    async run({ sock, msg, jid, args, reply }) {
        try {
            const query = args?.join(' ').trim();
            const clientId = process.env.JAMENDO_CLIENT_ID;

            if (!query) {
                return reply('🎵 Usage: .play <song name or artist>');
            }

            if (!clientId) {
                return reply('❌ JAMENDO_CLIENT_ID is missing in Heroku Config Vars.');
            }

            await reply(`🔎 Searching all available tracks for: *${query}*`);

            const params = {
                client_id: clientId,
                format: 'json',
                limit: 100,
                type: 'single albumtrack',
                audioformat: 'mp31',
                audiodlformat: 'mp31',
                prolicensing: 1
            };

            const responses = await Promise.all([
                axios.get(API, {
                    params: { ...params, namesearch: query },
                    timeout: 30000
                }),
                axios.get(API, {
                    params: { ...params, search: query },
                    timeout: 30000
                })
            ]);

            const tracks = [
                ...responses[0].data.results || [],
                ...responses[1].data.results || []
            ];

            const unique = [
                ...new Map(tracks.map(t => [t.id, t])).values()
            ];

            const ranked = unique
                .map(track => ({
                    track,
                    score: score(query, track)
                }))
                .sort((a, b) => b.score - a.score);

            const downloadable = ranked.filter(({ track }) =>
                track.audiodownload_allowed === true &&
                typeof track.audiodownload === 'string' &&
                track.audiodownload.startsWith('https://')
            );

            const best = downloadable[0];

            if (!best || best.score < 45) {
                const suggestions = ranked.slice(0, 8);

                if (!suggestions.length) {
                    return reply(
                        `❌ No matching tracks found for *${query}*.\n` +
                        'This song may not be in Jamendo.'
                    );
                }

                const list = suggestions.map((item, i) =>
                    `${i + 1}. ${item.track.name} — ${item.track.artist_name}`
                ).join('\n');

                return reply(
                    `🔎 No confident downloadable match for *${query}*.\n\n` +
                    `Closest results:\n${list}\n\n` +
                    'Try the exact song title and artist.'
                );
            }

            const track = best.track;

            const response = await axios.get(track.audiodownload, {
                responseType: 'arraybuffer',
                timeout: 60000,
                maxContentLength: 16 * 1024 * 1024
            });

            const audio = Buffer.from(response.data);

            if (!audio.length || audio.length > 16 * 1024 * 1024) {
                throw new Error('Invalid or oversized audio file.');
            }

            const title = track.name || 'Unknown Song';
            const artist = track.artist_name || 'Unknown Artist';

            const caption =
                `╭━━〔 🎧 MUSIC DOWNLOADER 〕━━╮\n\n` +
                `🎵 *Requested:* ${query}\n` +
                `◉ *Title:* ${title}\n` +
                `◉ *Artist:* ${artist}\n` +
                `◉ *Duration:* ${duration(track.duration)}\n` +
                `◉ *Status:* Downloaded ✅\n\n` +
                `🔗 *Source:* ${track.shareurl || 'Jamendo'}\n` +
                `📜 *Licence:* ${track.license_ccurl || 'See track licence'}\n\n` +
                `╰━━〔 HaSSaN BrOvHi MD 〕━━╯`;

            const logo = await axios.get(LOGO, {
                responseType: 'arraybuffer',
                timeout: 20000,
                maxContentLength: 5 * 1024 * 1024
            });

            await sock.sendMessage(jid, {
                image: Buffer.from(logo.data),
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
