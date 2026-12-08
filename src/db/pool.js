import mysql from 'mysql2/promise';
let pool;
export function getPool() {
  if (!process.env.DB_NAME || !process.env.DB_USER) throw Object.assign(new Error('Database is not configured. Set DB_NAME and DB_USER.'), { status: 503 });
  pool ??= mysql.createPool({ host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD || '', database: process.env.DB_NAME, waitForConnections: true, connectionLimit: 5, supportBigNumbers: true, bigNumberStrings: true });
  return pool;
}
