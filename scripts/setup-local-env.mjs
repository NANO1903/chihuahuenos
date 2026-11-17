import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const root = new URL('../', import.meta.url);
const template = readFileSync(new URL('.env.example', root), 'utf8')
  .replace(/^DB_PASSWORD=$/m, `DB_PASSWORD=${randomBytes(24).toString('hex')}`)
  .replace(/^JWT_SECRET=$/m, `JWT_SECRET=${randomBytes(48).toString('hex')}`);
try {
  writeFileSync(new URL('.env', root), template, { flag: 'wx', mode: 0o600 });
  console.log('Created local .env with generated secrets. Do not commit it.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Existing .env preserved. Consult .env.example for required settings.');
}
