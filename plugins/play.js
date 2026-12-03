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

function scoreMatch(query, track) {
    const q = normalize(query);
    const title = normalize(track.name);
    const artist = normalize(track.artist_name);

    if (!q || !title) return 0;

    // Exact title match
    if (q === title) return 100;

    // Title contains full query
    if (title.includes(q)) return 92;

    // Query contains full title
    if (q.includes(title) && title.length > 4) return 88;

    // Artist + title combination
    const full = `${title} ${artist}`;
    if (full.includes(q)) return 90;

    // Word matching
    const qWords = q.split(' ').filter(w => w.length > 1);
    const tWords = new Set(title.split(' '));
    const aWords = new Set(artist.split(' '));

    let matched = 0;
    for (const word of qWords) {
        if (tWords.has(word) || aWords.has(word)) matched++;
    }

    const wordScore = (matched / qWords.length) * 75;

    // Bonus if artist is mentioned
    let artistBonus = 0;
    if (artist && q.includes(artist.split(' ')[0])) artistBonus = 8;

    return Math.min(100, wordScore + artistBonus);
}

function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `\( {mins}: \){String(secs).padStart(2, '0')}`;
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
                return reply('🎵 Usage: .play <song name>\nExample: .play perfect ed sheeran');
            }

            if (!clientId) {
                return reply('❌ JAMENDO_CLIENT_ID is missing in .env!');
            }

            const common = {
                client_id: clientId,
                format: 'json',
                limit: 40,
                audioformat: 'mp31',
                audiodlformat: 'mp31',
                prolicensing: 1,
                include: 'musicinfo'
            };

            // Multiple search strategies
            const [titleRes, searchRes, fuzzyRes] = await Promise.all([
                axios.get(API, {
                    params: { ...common, namesearch: query },
                    timeout: 20000
                }),
                axios.get(API, {
                    params: { ...common, search: query },
                    timeout: 20000
                }),
                axios.get(API, {
                    params: { ...common, fuzzysearch: query },
                    timeout: 20000
                }).catch(() => ({ data: { results: [] } }))
            ]);

            const allTracks = [
                ...(titleRes.data.results || []),
                ...(searchRes.data.results || []),
                ...(fuzzyRes.data.results || [])
            ];

            // Remove duplicates
            const unique = [...new Map(allTracks.map(t => [t.id, t])).values()];

            if (!unique.length) {
                return reply(`❌ No results found for *${query}* on Jamendo.\n\nNote: Jamendo only has free/independent music.`);
            }

            // Rank tracks
            const ranked = unique
                .map(track => ({
                    track,
                    score: scoreMatch(query, track)
                }))
                .sort((a, b) => b.score - a.score);

            const best = ranked[0];

            // Strong match → download directly
            if (best.score >= 82) {
                return await sendTrack(sock, msg, jid, best.track, query, reply);
            }

            // Weak match → show options
            const top = ranked.slice(0, 6);

            let text = `🔎 *Best matches for:* ${query}\n\n`;
            top.forEach((item, i) => {
                text += `*${i + 1}.* ${item.track.name}\n`;
                text += `   🎤 ${item.track.artist_name || 'Unknown'}\n`;
                text += `   ⏱ ${formatDuration(item.track.duration || 0)} | Score: ${Math.round(item.score)}\n\n`;
            });

            text += `Reply with number (1-${top.length}) to download\nOr type the full song name again.`;

            // Store temporary selection (simple way)
            global.playSession = global.playSession || {};
            global.playSession[msg.sender] = {
                tracks: top.map(t => t.track),
                query,
                time: Date.now()
            };

            await reply(text);

        } catch (error) {
            console.error('PLAY ERROR:', error);
            await reply(`❌ Failed!\n${error.message}`);
        }
    }
};

// Separate function to send the track
async function sendTrack(sock, msg, jid, track, query, reply) {
    if (
        track.audiodownload_allowed !== true ||
        !track.audiodownload ||
        !track.audiodownload.startsWith('https://')
    ) {
        return reply('❌ This track is not available for download.');
    }

    const audioResponse = await axios.get(track.audiodownload, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxContentLength: 18 * 1024 * 1024
    });

    const audio = Buffer.from(audioResponse.data);

    if (!audio.length) throw new Error('Empty audio file');

    const title = track.name || 'Unknown';
    const artist = track.artist_name || 'Unknown Artist';

    const caption =
`╭━━〔 🎧 HaSSaN BrOvHi 〕━━╮

🎵 *Requested:* ${query}
◉ *Title:* ${title}
◉ *Artist:* ${artist}
◉ *Duration:* ${formatDuration(Number(track.duration) || 0)}
◉ *Status:* Downloaded ✅

🔗 ${track.shareurl || 'Jamendo'}
📜 ${track.license_ccurl || 'Creative Commons'}

╰━━〔 POWERED BY HaSSaN BrOvHi 〕━━╯`;

    // Send logo + caption
    try {
        const logoRes = await axios.get(LOGO, {
            responseType: 'arraybuffer',
            timeout: 15000
        });
        await sock.sendMessage(jid, {
            image: Buffer.from(logoRes.data),
            caption
        }, { quoted: msg });
    } catch {
        await sock.sendMessage(jid, { text: caption }, { quoted: msg });
    }

    // Send audio
    await sock.sendMessage(jid, {
        audio,
        mimetype: 'audio/mpeg',
        fileName: `${title.replace(/[\\/:*?"<>|]/g, '_')}.mp3`,
        ptt: false
    }, { quoted: msg });
                               }
