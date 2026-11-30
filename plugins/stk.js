// Sticker engine: media -> WebP (ffmpeg) and pack/author metadata (EXIF) written in pure JS.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import ffmpegPath from 'ffmpeg-static';

const FFMPEG = process.env.FFMPEG_PATH || ffmpegPath || 'ffmpeg';

const FILTERS = {
  // whole picture, transparent padding
  full: 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
  // square crop from the centre
  crop: 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512,format=rgba',
  // circle
  circle:
    "scale=512:512:force_original_aspect_ratio=increase,crop=512:512,format=yuva420p," +
    "geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='if(lt(hypot(X-256,Y-256),256),255,0)'",
  // rounded corners (radius 90)
  round:
    "scale=512:512:force_original_aspect_ratio=increase,crop=512:512,format=yuva420p," +
    "geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':" +
    "a='if(gt(gt(abs(X-256),166)*gt(abs(Y-256),166),0)*gt(hypot(abs(X-256)-166,abs(Y-256)-166),90),0,255)'",
};

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
    const timer = setTimeout(() => p.kill('SIGKILL'), 60_000);
    p.on('error', (e) => { clearTimeout(timer); reject(new Error(`ffmpeg not available (${e.code || e.message})`)); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve();
      console.error('[stk] ffmpeg failed:', err.split('\n').slice(-6).join(' | '));
      reject(new Error('Could not convert this media.'));
    });
  });
}

/** media buffer -> WebP buffer. shape: full | crop | circle | round */
export async function toWebp(input, { video = false, shape = 'full' } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'stk-'));
  try {
    const src = path.join(dir, 'in');
    const out = path.join(dir, 'out.webp');
    await fs.writeFile(src, input);

    const qualities = video ? [45, 30, 18] : [60, 40, 25];
    const maxBytes = video ? 500 * 1024 : 100 * 1024;
    const vf = (video ? 'fps=15,' : '') + FILTERS[shape];
    let buf;
    for (const q of qualities) {
      await runFfmpeg([
        '-y', ...(video ? ['-t', '10'] : []), '-i', src, '-vf', vf,
        '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(q), '-compression_level', '6',
        '-loop', '0', '-an', '-vsync', '0', out,
      ]);
      buf = await fs.readFile(out);
      if (buf.length <= maxBytes) break; // small enough for WhatsApp
    }
    return buf;
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

function buildExif(pack, author) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': crypto.randomBytes(16).toString('hex'),
    'sticker-pack-name': pack,
    'sticker-pack-publisher': author,
    emojis: [],
  }), 'utf8');
  const head = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  head.writeUInt32LE(json.length, 14);
  return Buffer.concat([head, json]);
}

/** Writes pack/author into a WebP sticker (keeps animation). Returns the input untouched on any problem. */
export function addExif(webp, pack, author) {
  try {
    if (webp.length < 20 || webp.toString('ascii', 0, 4) !== 'RIFF' || webp.toString('ascii', 8, 12) !== 'WEBP') return webp;
    const chunks = [];
    for (let off = 12; off + 8 <= webp.length; ) {
      const size = webp.readUInt32LE(off + 4);
      chunks.push({ id: webp.toString('ascii', off, off + 4), data: webp.subarray(off + 8, off + 8 + size) });
      off += 8 + size + (size & 1);
    }
    let i = chunks.findIndex((c) => c.id === 'VP8X');
    if (i === -1) {
      // Simple (opaque) WebP: wrap it in an extended header so it can carry metadata.
      const img = chunks[0];
      let w, h;
      if (img.id === 'VP8 ') {
        w = img.data.readUInt16LE(6) & 0x3fff;
        h = img.data.readUInt16LE(8) & 0x3fff;
      } else if (img.id === 'VP8L') {
        const b = img.data.readUInt32LE(1);
        w = (b & 0x3fff) + 1;
        h = ((b >> 14) & 0x3fff) + 1;
      } else return webp;
      const d = Buffer.alloc(10);
      d.writeUIntLE(w - 1, 4, 3);
      d.writeUIntLE(h - 1, 7, 3);
      chunks.unshift({ id: 'VP8X', data: d });
      i = 0;
    }
    const flags = Buffer.from(chunks[i].data);
    flags[0] |= 0x08; // "has EXIF" flag
    chunks[i] = { id: 'VP8X', data: flags };
    const kept = chunks.filter((c) => c.id !== 'EXIF');
    kept.push({ id: 'EXIF', data: buildExif(pack, author) });

    const parts = kept.map((c) => {
      const h = Buffer.alloc(8);
      h.write(c.id, 0, 'ascii');
      h.writeUInt32LE(c.data.length, 4);
      return Buffer.concat([h, c.data, Buffer.alloc(c.data.length & 1)]);
    });
    const body = Buffer.concat([Buffer.from('WEBP'), ...parts]);
    const riff = Buffer.alloc(8);
    riff.write('RIFF', 0, 'ascii');
    riff.writeUInt32LE(body.length, 4);
    return Buffer.concat([riff, body]);
  } catch {
    return webp;
  }
}
