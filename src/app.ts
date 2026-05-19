import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox'
import { type FastifyError, fastify } from 'fastify'

import { config } from './config.js'
import { HttpError } from './errors.js'
import { messageRoutes } from './routes/messages.js'
import { sessionRoutes } from './routes/sessions.js'
import { SessionManager } from './zapo/manager.js'

declare module 'fastify' {
  interface FastifyInstance {
    manager: SessionManager
  }
}

export const buildApp = async () => {
  const manager = new SessionManager()
  await manager.init()

  const app = fastify({ logger: { level: config.logLevel } }).withTypeProvider<TypeBoxTypeProvider>()

  app.decorate('manager', manager)
  app.addHook('onClose', () => manager.shutdown())

  app.addHook('onRequest', async (request, reply) => {
    if (request.url === '/health') return
    if (request.headers['x-api-key'] !== config.apiKey) {
      return reply.code(401).send({ error: 'invalid or missing api key' })
    }
  })

  app.setErrorHandler((error: FastifyError, _request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({ error: error.message })
    }
    if (error.validation) {
      return reply.code(400).send({ error: error.message })
    }
    app.log.error(error)
    return reply.code(500).send({ error: 'internal server error' })
  })

  app.get('/health', () => ({ status: 'ok' }))
  await app.register(sessionRoutes)
  await app.register(messageRoutes)

  return app
}
