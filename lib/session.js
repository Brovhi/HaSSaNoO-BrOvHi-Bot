import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const SESSION_PREFIX = 'HASSAN~';

export const encodeSession = (credsJson) =>
  SESSION_PREFIX + zlib.gzipSync(Buffer.from(credsJson)).toString('base64');

export function restoreSession(sessionDir, sessionId) {
  if (!sessionId) return false;
  const credsPath = path.join(sessionDir, 'creds.json');
  if (fs.existsSync(credsPath)) return false;
  if (!sessionId.startsWith(SESSION_PREFIX)) throw new Error('Invalid SESSION_ID format');
  const json = zlib.gunzipSync(Buffer.from(sessionId.slice(SESSION_PREFIX.length), 'base64')).toString();
  JSON.parse(json);
  fs.mkdirSync(sessionDir, { recursive: true });
  fs.writeFileSync(credsPath, json);
  return true;
}
