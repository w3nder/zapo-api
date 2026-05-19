import type { WaClient } from 'zapo-js'

import { extractText, messageType } from './util.js'

export type SessionStatus = 'connecting' | 'qr' | 'open' | 'close'

interface QrEvent {
  qr: string
  ttlMs: number
}

interface ConnectionEvent {
  status: string
  reason?: unknown
}

interface MessageEvent {
  isSender?: boolean
  chatJid?: string
  senderJid?: string
  isGroupChat?: boolean
  timestampSeconds?: number
  message?: unknown
}

export interface SessionView {
  id: string
  status: SessionStatus
  me: string | null
  webhookUrl: string | null
  qr: { value: string; ttlMs: number } | null
  pairingCode: string | null
  lastError: string | null
}

export class Session {
  status: SessionStatus = 'connecting'
  me: string | null = null
  qr: { value: string; ttlMs: number } | null = null
  pairingCode: string | null = null
  lastError: string | null = null

  constructor(
    readonly id: string,
    readonly client: WaClient,
    public webhookUrl: string | null
  ) {
    client.on('auth_qr', (event: unknown) => {
      const { qr, ttlMs } = event as QrEvent
      this.status = 'qr'
      this.qr = { value: qr, ttlMs }
    })
    client.on('auth_pairing_code', (event: unknown) => {
      this.pairingCode = (event as { code: string }).code
    })
    client.on('auth_paired', (event: unknown) => {
      this.me = (event as { credentials: { meJid?: string | null } }).credentials.meJid ?? null
      this.pairingCode = null
    })
    client.on('connection', (event: unknown) => {
      const connection = event as ConnectionEvent
      if (connection.status === 'open') {
        this.status = 'open'
        this.qr = null
        this.lastError = null
      } else {
        this.status = 'close'
        this.lastError = connection.reason ? String(connection.reason) : null
      }
    })
    client.on('message', (event: unknown) => {
      void this.#forward(event as MessageEvent)
    })
  }

  view(): SessionView {
    return {
      id: this.id,
      status: this.status,
      me: this.me,
      webhookUrl: this.webhookUrl,
      qr: this.qr,
      pairingCode: this.pairingCode,
      lastError: this.lastError
    }
  }

  async #forward(event: MessageEvent): Promise<void> {
    if (!this.webhookUrl || event.isSender) return
    try {
      await fetch(this.webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sessionId: this.id,
          chatJid: event.chatJid ?? null,
          senderJid: event.senderJid ?? null,
          isGroup: event.isGroupChat ?? false,
          timestamp: event.timestampSeconds ?? null,
          type: messageType(event.message),
          text: extractText(event.message)
        })
      })
    } catch {
      this.lastError = 'webhook delivery failed'
    }
  }
}
