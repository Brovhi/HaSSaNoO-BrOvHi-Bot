const axios = require('axios');
const cheerio = require('cheerio');
const { bot } = require('../lib');

class XXXHandler {
  constructor() {
    this.baseUrl = 'https://www.xnxx.com';
  }

  async search(query) {
    if (!query) throw new Error('Search query is required.');

    try {
      const page = Math.floor(Math.random() * 3) + 1;
      const searchUrl = `${this.baseUrl}/search/${encodeURIComponent(query)}/${page}`;
      const { data } = await axios.get(searchUrl, { timeout: 10000 });
      const $ = cheerio.load(data);
      const results = [];

      $('div.mozaique').each((_, section) => {
        const links = $(section).find('div.thumb a')
          .map((_, el) => this.baseUrl + $(el).attr('href').replace('/THUMBNUM/', '/'))
          .get();

        const titles = $(section).find('div.thumb-under a')
          .map((_, el) => $(el).attr('title') || 'Untitled')
          .get();

        const infos = $(section).find('div.thumb-under p.metadata')
          .map((_, el) => $(el).text().trim())
          .get();

        links.forEach((link, i) => {
          if (titles[i] && infos[i]) {
            results.push({
              title: titles[i],
              info: infos[i],
              link: link,
            });
          }
        });
      });

      if (!results.length) throw new Error('No results found.');
      
      return {
        code: 200,
        status: true,
        result: results,
      };
    } catch (err) {
      throw new Error(`Search failed: ${err.message}`);
    }
  }

  async download(link) {
    if (!link) throw new Error('Video link is required.');

    try {
      const { data } = await axios.get(link, { timeout: 10000 });
      const $ = cheerio.load(data);

      const videoScript = $('#video-player-bg > script:nth-child(6)').html();
      if (!videoScript) throw new Error('Video player script not found.');

      const extract = (regex) => {
        const match = videoScript.match(regex);
        return match ? match[1] : null;
      };

      const files = {
        low: extract(/html5player\.setVideoUrlLow\('(.*?)'\);/),
        high: extract(/html5player\.setVideoUrlHigh\('(.*?)'\);/),
      };

      if (!files.low && !files.high) throw new Error('No downloadable video URLs found.');

      const title = $('meta[property="og:title"]').attr('content') || 'Untitled Video';

      return { title, files };
    } catch (err) {
      throw new Error(`Download failed: ${err.message}`);
    }
  }
}

const xxxHandler = new XXXHandler();

bot(
  {
    pattern: 'x ?(.*)',
    fromMe: true,
    desc: 'Search and download XXX content.',
    type: 'search',
  },
  async (message, match) => {
    const query = match.trim();
    if (!query) return await message.send(' 𝘜𝘴𝘢𝘨𝘦: `search Raza leak`');

    try {
      const searchResult = await xxxHandler.search(query);
      const topResults = searchResult.result.slice(0, 3);

      for (const video of topResults) {
        try {
          const downloadData = await xxxHandler.download(video.link);

          if (downloadData.files.high) {
            try {
              const res = await axios.get(downloadData.files.high, {
                responseType: 'arraybuffer',
                timeout: 30000,
              });

              const buffer = Buffer.from(res.data);
              await message.send(
                buffer,
                {
                  fileName: `${downloadData.title}.mp4`,
                  mimetype: 'video/mp4',
                  caption: `🎬 𝘛𝘪𝘵𝘭𝘦: ${downloadData.title}\n📄 𝘐𝘯𝘧𝘰: ${video.info}`,
                },
                'video'
              );
            } catch (bufferErr) {
              await message.send(`❌ 𝘝𝘪𝘥𝘦𝘰 𝘥𝘰𝘸𝘯𝘭𝘰𝘢𝘥 𝘧𝘢𝘪𝘭𝘦𝘥: ${bufferErr.message}`);
            }
          } else {
            await message.send(`⚠️ 𝘕𝘰 𝘩𝘪𝘨𝘩-𝘲𝘶𝘢𝘭𝘪𝘵𝘺 𝘷𝘪𝘥𝘦𝘰 𝘢𝘷𝘢𝘪𝘭𝘢𝘣𝘭𝘦 𝘧𝘰𝘳: *${video.title}*`);
          }
        } catch (dlErr) {
          await message.send(`❌ 𝘌𝘳𝘳𝘰𝘳 𝘥𝘰𝘸𝘯𝘭𝘰𝘢𝘥𝘪𝘯𝘨 *${video.title}*: ${dlErr.message}`);
        }
      }
    } catch (err) {
      await message.send(`❌ 𝘚𝘦𝘢𝘳𝘤𝘩 𝘧𝘢𝘪𝘭𝘦𝘥: ${err.message}`);
    }
  }
);

module.exports = { xxxHandler };
