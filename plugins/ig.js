export default {
  name: 'ig',
  category: 'DOWNLOADER',
  aliases: ['instagram', 'insta'],

  async run(ctx) {
    const url = (ctx.text || '').trim();

    if (!url) {
      return ctx.reply('📸 Usage: .ig Instagram_Reel_URL');
    }

    if (!/^https:\/\/(www\.)?instagram\.com\/(reel|reels|p|tv)\//i.test(url)) {
      return ctx.reply('❌ Please provide a valid Instagram URL.');
    }

    const key = process.env.IG_API_KEY;

    if (!key) {
      return ctx.reply('❌ IG_API_KEY is missing from Heroku Config Vars.');
    }

    try {
      await ctx.reply('⏳ Downloading Instagram video...');

      const endpoint = new URL(
        'https://instagram-reels-downloader-api.p.rapidapi.com/download'
      );

      endpoint.searchParams.set('url', url);

      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'x-rapidapi-key': key,
          'x-rapidapi-host':
            'instagram-reels-downloader-api.p.rapidapi.com'
        },
        signal: AbortSignal.timeout(45000)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `API Error ${response.status}`);
      }

      const mediaUrl = data?.data?.medias?.[0]?.url;

      if (!mediaUrl) {
        throw new Error('No downloadable video found in API response.');
      }

      const parsed = new URL(mediaUrl);

      if (parsed.protocol !== 'https:') {
        throw new Error('Invalid media URL.');
      }

      const videoResponse = await fetch(parsed, {
        signal: AbortSignal.timeout(60000)
      });

      if (!videoResponse.ok) {
        throw new Error('Could not download the video.');
      }

      const buffer = Buffer.from(
        await videoResponse.arrayBuffer()
      );

      if (buffer.length > 50 * 1024 * 1024) {
        throw new Error('Video exceeds the 50 MB limit.');
      }

      const jid = ctx.jid || ctx.msg?.key?.remoteJid;

      if (!ctx.sock || !jid) {
        throw new Error('WhatsApp context unavailable.');
      }

      await ctx.sock.sendMessage(
        jid,
        {
          video: buffer,
          mimetype: 'video/mp4',
          caption: '📸 Instagram Reel\n\nPowered by HaSSaN BrOvHi'
        },
        { quoted: ctx.msg }
      );

    } catch (error) {
      console.error('[IG ERROR]', error.message);
      return ctx.reply(`❌ Instagram download failed: ${error.message}`);
    }
  }
};
