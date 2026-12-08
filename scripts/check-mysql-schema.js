import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';

// This script only targets the temporary server it creates. No shared DB config.
const bin = process.env.MYSQL_BIN_DIR || 'C:/Program Files/MySQL/MySQL Server 8.0/bin';
const executable = (name) => join(bin, process.platform === 'win32' ? `${name}.exe` : name);
const directory = await mkdtemp(join(tmpdir(), 'balay-mysql-schema-'));
const schema = await readFile('src/db/schema.sql', 'utf8');
const lines = [];
const log = (line) => { lines.push(line); console.log(line); };
let server;
let serverOutput = '';
let ready = false;
let failure;

const socket = createServer();
await new Promise((resolve, reject) => { socket.once('error', reject); socket.listen(0, '127.0.0.1', resolve); });
const port = socket.address().port;
await new Promise((resolve) => socket.close(resolve));
const args = ['--no-defaults', '--protocol=TCP', '--host=127.0.0.1', `--port=${port}`, '--user=root', '--skip-password', '--batch', '--skip-column-names', '--default-character-set=utf8mb4'];
function sql(statement, expectedError) {
  const result = spawnSync(executable('mysql'), args, { input: statement, encoding: 'utf8', windowsHide: true, timeout: 15000 });
  if (expectedError) {
    assert.notEqual(result.status, 0, 'Expected the database to reject invalid data');
    assert.match(result.stderr, new RegExp(`ERROR ${expectedError}\\b`));
  } else {
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr);
  }
  return result.stdout.trim();
}
const query = (statement, error) => sql(`USE boarding_house_db; ${statement}`, error);
try {
  const init = spawnSync(executable('mysqld'), ['--no-defaults', '--initialize-insecure', `--datadir=${directory}`], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  if (init.error) throw init.error;
  assert.equal(init.status, 0, init.stderr);
  server = spawn(executable('mysqld'), ['--no-defaults', `--datadir=${directory}`, `--port=${port}`, '--bind-address=127.0.0.1', '--mysqlx=OFF', '--skip-log-bin', '--innodb-buffer-pool-size=32M', '--console'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', (data) => { serverOutput += data; });
  server.stderr.on('data', (data) => { serverOutput += data; });
  let launchError;
  server.on('error', (error) => { launchError = error; });
  for (let attempt = 0; attempt < 150; attempt++) {
    if (launchError) throw launchError;
    if (server.exitCode !== null) throw new Error(serverOutput);
    const ping = spawnSync(executable('mysqladmin'), [...args.slice(0, 6), 'ping'], { encoding: 'utf8', windowsHide: true, timeout: 1000 });
    if (ping.status === 0) { ready = true; break; }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.ok(ready, `Temporary server failed to become ready: ${serverOutput}`);
  log(`MySQL version: ${sql('SELECT VERSION();')}`);
  sql(schema);
  assert.equal(query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE';"), '6');
  assert.equal(query("SELECT COUNT(*) FROM information_schema.views WHERE table_schema=DATABASE() AND security_type='INVOKER';"), '2');
  log('PASS: fresh import creates six tables and two invoker-security views.');
  query(`INSERT INTO users (full_name,email,password_hash,role) VALUES
    ('Test Landlord','landlord@example.test','isolated-test-only','landlord'),
    ('Test Student','student@example.test','isolated-test-only','student');
    INSERT INTO listings (landlord_id,title,description,address,city,monthly_rent,amenities)
      VALUES (1,'Test room','Isolated fixture','Test address','Test city',1000,JSON_ARRAY('Wi-Fi'));
    INSERT INTO tenancies (listing_id,tenant_id,monthly_rent,start_date,status)
      VALUES (1,2,1000,CURRENT_DATE()-INTERVAL 30 DAY,'active'),(1,2,1000,CURRENT_DATE()-INTERVAL 30 DAY,'ended');
    INSERT INTO rent_schedules (tenancy_id,due_date,amount_due) VALUES
      (1,CURRENT_DATE()-INTERVAL 4 DAY,1000),(1,CURRENT_DATE()-INTERVAL 3 DAY,1000),
      (1,CURRENT_DATE()+INTERVAL 1 DAY,1000),(1,CURRENT_DATE()-INTERVAL 2 DAY,1000),
      (1,CURRENT_DATE()-INTERVAL 1 DAY,1000),(2,CURRENT_DATE()-INTERVAL 1 DAY,1000),
      (1,CURRENT_DATE(),1000);
    INSERT INTO rent_payments (rent_schedule_id,amount) VALUES (1,100),(4,1000),(5,1100);`);
  sql(schema);
  assert.equal(query('SELECT COUNT(*) FROM listings;'), '1');
  assert.equal(query('SELECT COUNT(*) FROM rent_payments;'), '3');
  log('PASS: reapplying the schema preserves existing fixture records.');
  const listing = (rent, amenities, available = '1', landlord = '1') => `INSERT INTO listings (landlord_id,title,description,address,city,monthly_rent,amenities,is_available) VALUES (${landlord},'Invalid fixture','Test','Test','Test',${rent},${amenities},${available});`;
  query(listing('0', "JSON_ARRAY()"), 3819);
  query(listing('-1', "JSON_ARRAY()"), 3819);
  query(listing('1000', "JSON_OBJECT()"), 3819);
  query(listing('1000', "JSON_ARRAY()", '2'), 3819);
  query(listing('1000', "JSON_ARRAY()", '1', '999'), 1452);
  query("INSERT INTO users (full_name,email,password_hash,role) VALUES ('Duplicate','student@example.test','test','student');", 1062);
  query("INSERT INTO tenancies (listing_id,tenant_id,monthly_rent,start_date,end_date) VALUES (1,2,1000,'2026-02-02','2026-02-01');", 3819);
  query('INSERT INTO rent_payments (rent_schedule_id,amount) VALUES (1,0);', 3819);
  query('INSERT INTO rent_schedules (tenancy_id,due_date,amount_due) VALUES (1,CURRENT_DATE(),1000);', 1062);
  log('PASS: nine invalid writes rejected with the expected constraint error codes.');
  assert.equal(query('SELECT payment_status FROM rent_schedule_balances ORDER BY rent_schedule_id;').replaceAll('\r', ''), 'partial\noverdue\ndue\npaid\npaid\noverdue\ndue');
  assert.equal(query('SELECT balance_due FROM rent_schedule_balances WHERE rent_schedule_id=5;'), '0.00');
  assert.equal(query('SELECT rent_schedule_id FROM overdue_rent ORDER BY rent_schedule_id;').replaceAll('\r', ''), '1\n2');
  log('PASS: partial, overdue, future, paid, overpaid and due-today balances; ended tenancies excluded from overdue.');
} catch (error) {
  failure = error;
  log(`FAIL: ${error.message}`);
} finally {
  if (server) {
    if (ready) spawnSync(executable('mysqladmin'), [...args.slice(0, 6), 'shutdown'], { encoding: 'utf8', windowsHide: true, timeout: 15000 });
    if (server.exitCode === null) server.kill();
    if (server.exitCode === null) await new Promise((resolve) => server.once('exit', resolve));
  }
  // Verify the exact generated directory is inside the OS temp directory.
  const temporaryRoot = resolve(tmpdir()) + sep;
  const target = resolve(directory);
  assert.ok(target.startsWith(temporaryRoot) && target.slice(temporaryRoot.length).startsWith('balay-mysql-schema-'));
  await rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  log('Temporary MySQL server stopped; temporary database files removed.');
  await writeFile('docs/mysql-schema-results.txt', lines.join('\n') + '\n');
}
if (failure) throw failure;
