require('dotenv').config({ path: require('node:path').resolve(__dirname, '../../.env') })

const sslSetting = process.env.DB_SSL !== undefined ? process.env.DB_SSL : process.env.DB_ssl
const sslEnabled = ['true', '1', 'yes'].includes((sslSetting || '').toLowerCase())

const common = {
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : process.env.DB_PASS,
  database: process.env.DB_NAME,
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  dialect: 'mysql',
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  dialectOptions: {
    charset: 'utf8mb4',
    ...(sslEnabled ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
  },
  define: {
    charset: 'utf8mb4',
    collate: 'utf8mb4_unicode_ci',
    underscored: true,
  },
  logging: false,
}

module.exports = {
  development: common,
  test: { ...common, logging: false },
  production: common,
}
