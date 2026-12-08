import mysql from 'mysql2/promise';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { migrate } from '../src/db/migrate.js';
import assert from 'node:assert/strict';

const name = `balay_test_${randomBytes(8).toString('hex')}`;
const config = { host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD || '' };
const admin = await mysql.createConnection({ ...config, multipleStatements: true });
let pool;
let output = '';
try {
  const schema = (await readFile('src/db/schema.sql', 'utf8')).replaceAll('boarding_house_db', name);
  await admin.query(schema);
  pool = mysql.createPool({ ...config, database: name });
  await migrate(pool);
  await migrate(pool);
  await pool.end(); pool = null;
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--test', 'test/listing-mysql.test.js'], { env: { ...process.env, DB_NAME: name, TEST_DB_NAME: name }, windowsHide: true });
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { output += chunk; process.stdout.write(chunk); });
    child.on('error', reject); child.on('exit', resolve);
  });
  assert.equal(code, 0, 'MySQL integration tests failed');
} finally {
  if (pool) await pool.end();
  assert.match(name, /^balay_test_[a-f0-9]+$/);
  await admin.query(`DROP DATABASE \`${name}\``);
  await admin.end();
  output += '\nIsolated test database removed. Shared database records were not changed.\n';
  await writeFile('docs/listing-mysql-results.txt', output);
}
