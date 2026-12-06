require('dotenv').config({ path: require('node:path').resolve(__dirname, '../../.env') })

const common = {
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : process.env.DB_PASS,
  database: process.env.DB_NAME,
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  dialect: 'mysql',
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  dialectOptions: { charset: 'utf8mb4' },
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
