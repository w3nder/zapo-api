import { Type as T } from '@sinclair/typebox'

export const CreateSessionBody = T.Object({
  id: T.Optional(T.String({ minLength: 1, maxLength: 64 })),
  webhookUrl: T.Optional(T.String({ minLength: 1 }))
})

export const SessionParams = T.Object({
  id: T.String({ minLength: 1 })
})

export const PairingCodeBody = T.Object({
  phoneNumber: T.String({ minLength: 6 })
})

export const SendMessageBody = T.Object({
  to: T.String({ minLength: 1 }),
  text: T.Optional(T.String({ minLength: 1 })),
  type: T.Optional(
    T.Union([T.Literal('image'), T.Literal('video'), T.Literal('audio'), T.Literal('document')])
  ),
  media: T.Optional(T.String({ minLength: 1 })),
  mimetype: T.Optional(T.String({ minLength: 1 })),
  caption: T.Optional(T.String()),
  fileName: T.Optional(T.String())
})
