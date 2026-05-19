import { buildApp } from './app.js'
import { config } from './config.js'

const app = await buildApp()

const close = (): void => {
  void app.close().then(() => process.exit(0))
}

process.on('SIGINT', close)
process.on('SIGTERM', close)

try {
  await app.listen({ host: config.host, port: config.port })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
