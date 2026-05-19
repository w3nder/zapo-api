import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { toDataURL } from 'qrcode'

import { CreateSessionBody, PairingCodeBody, SessionParams } from '../schemas.js'

export const sessionRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.post('/sessions', { schema: { body: CreateSessionBody } }, async (request, reply) => {
    const session = await app.manager.create(request.body)
    return reply.code(201).send(session.view())
  })

  app.get('/sessions', () => app.manager.list().map((session) => session.view()))

  app.get('/sessions/:id', { schema: { params: SessionParams } }, (request) =>
    app.manager.get(request.params.id).view()
  )

  app.get('/sessions/:id/qr', { schema: { params: SessionParams } }, async (request) => {
    const session = app.manager.get(request.params.id)
    return {
      status: session.status,
      qr: session.qr?.value ?? null,
      qrImage: session.qr ? await toDataURL(session.qr.value) : null,
      ttlMs: session.qr?.ttlMs ?? null
    }
  })

  app.post(
    '/sessions/:id/pairing-code',
    { schema: { params: SessionParams, body: PairingCodeBody } },
    async (request) => ({
      code: await app.manager.requestPairingCode(request.params.id, request.body.phoneNumber)
    })
  )

  app.delete('/sessions/:id', { schema: { params: SessionParams } }, async (request, reply) => {
    await app.manager.remove(request.params.id)
    return reply.code(204).send()
  })
}
