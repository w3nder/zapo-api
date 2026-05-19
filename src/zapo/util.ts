import { badRequest } from '../errors.js'

export interface ResolvedMedia {
  data: Uint8Array
  mimetype: string | null
}

export const normalizeJid = (to: string): string =>
  to.includes('@') ? to : `${to.replace(/\D/g, '')}@s.whatsapp.net`

export const extractText = (message: unknown): string | null => {
  if (!message || typeof message !== 'object') return null
  const value = message as Record<string, { text?: string; caption?: string } & string>
  return (
    value.conversation ??
    value.extendedTextMessage?.text ??
    value.imageMessage?.caption ??
    value.videoMessage?.caption ??
    value.documentMessage?.caption ??
    null
  )
}

export const messageType = (message: unknown): string | null => {
  if (!message || typeof message !== 'object') return null
  for (const [key, value] of Object.entries(message)) {
    if (value !== null && value !== undefined) return key
  }
  return null
}

export const resolveMedia = async (input: string): Promise<ResolvedMedia> => {
  const dataUri = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(input)
  if (dataUri) {
    const [, mime, base64, payload = ''] = dataUri
    return {
      data: base64 ? Buffer.from(payload, 'base64') : Buffer.from(decodeURIComponent(payload)),
      mimetype: mime ?? null
    }
  }
  if (/^https?:\/\//i.test(input)) {
    const response = await fetch(input)
    if (!response.ok) throw badRequest(`failed to fetch media (${response.status})`)
    return {
      data: new Uint8Array(await response.arrayBuffer()),
      mimetype: response.headers.get('content-type')
    }
  }
  return { data: Buffer.from(input, 'base64'), mimetype: null }
}
