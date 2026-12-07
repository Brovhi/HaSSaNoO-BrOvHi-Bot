import { PAGES } from './_pages.js';

export default function handler(req, res) {
  const mode = req.query?.mode === 'qr' ? 'qr' : 'pair';
  res.statusCode = 200;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(PAGES[mode]);
}
