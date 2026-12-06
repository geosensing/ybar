import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import db from './index';
import { createTables } from './schema';

const [role, email, name] = process.argv.slice(2);
if (!['admin', 'worker'].includes(role) || !email?.includes('@') || !name) {
  throw new Error('Usage: create-user <admin|worker> <email> <name> (read password from stdin)');
}
const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
if (password.length < 12 || Buffer.byteLength(password) > 72) {
  throw new Error('Use at least 12 characters and at most 72 bytes.');
}
createTables(db);
db.prepare('INSERT INTO users (role, email, name, password_hash) VALUES (?, ?, ?, ?)')
  .run(role, email, name, bcrypt.hashSync(password, 12));
db.close();
