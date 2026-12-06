require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env') })
const app = require('./app')
const sequelize = require('./config/db')

async function startServer() {
  await sequelize.authenticate()
  const port = Number(process.env.PORT || 5000)
  const server = app.listen(port, () => {
    console.log(`Server listening on port ${port}`)
  })

  const shutdown = async () => {
    server.close(async (error) => {
      if (error) {
        console.error('HTTP server shutdown failed:', error)
        process.exitCode = 1
      }

      try {
        await sequelize.close()
      } catch (closeError) {
        console.error('Database shutdown failed:', closeError)
        process.exitCode = 1
      }
    })
  }

  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

startServer().catch((error) => {
  console.error('Server startup failed:', error.message)
  process.exitCode = 1
})
