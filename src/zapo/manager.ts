import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { createSqliteStore } from '@zapo-js/store-sqlite'
import { createPinoLogger, createStore, type Logger, type LogLevel, WaClient } from 'zapo-js'

import { config } from '../config.js'
import { conflict, notFound } from '../errors.js'
import { Session } from './session.js'

interface RegistryEntry {
  id: string
  webhookUrl: string | null
}

const PROVIDERS = {
  auth: 'sqlite',
  signal: 'sqlite',
  preKey: 'sqlite',
  session: 'sqlite',
  identity: 'sqlite',
  senderKey: 'sqlite',
  appState: 'sqlite',
  messages: 'sqlite',
  threads: 'sqlite',
  contacts: 'sqlite',
  privacyToken: 'sqlite'
} as const

export class SessionManager {
  readonly #sessions = new Map<string, Session>()
  readonly #registryPath = join(config.dataDir, 'registry.json')
  #store!: ReturnType<typeof createStore>
  #logger!: Logger

  async init(): Promise<void> {
    await mkdir(config.dataDir, { recursive: true })
    this.#logger = await createPinoLogger({ level: config.logLevel as LogLevel, pretty: true })
    this.#store = createStore({
      backends: {
        sqlite: createSqliteStore({ path: join(config.dataDir, 'zapo.sqlite'), driver: 'auto' })
      },
      providers: PROVIDERS
    })
    for (const entry of await this.#readRegistry()) {
      this.#spawn(entry.id, entry.webhookUrl)
    }
  }

  list(): Session[] {
    return [...this.#sessions.values()]
  }

  get(id: string): Session {
    const session = this.#sessions.get(id)
    if (!session) throw notFound(`session ${id} not found`)
    return session
  }

  async create(input: { id?: string; webhookUrl?: string }): Promise<Session> {
    const id = input.id ?? randomUUID()
    if (this.#sessions.has(id)) throw conflict(`session ${id} already exists`)
    const session = this.#spawn(id, input.webhookUrl ?? null)
    await this.#persist()
    return session
  }

  async remove(id: string): Promise<void> {
    const session = this.get(id)
    await session.client.logout().catch(() => undefined)
    await session.client.disconnect().catch(() => undefined)
    this.#sessions.delete(id)
    await this.#persist()
  }

  async requestPairingCode(id: string, phoneNumber: string): Promise<string> {
    const session = this.get(id)
    if (session.status === 'open') throw conflict('session is already authenticated')
    if (session.status !== 'qr') throw conflict('session is not ready, retry shortly')
    return session.client.requestPairingCode(phoneNumber.replace(/\D/g, ''))
  }

  async shutdown(): Promise<void> {
    await Promise.all(
      this.list().map((session) => session.client.disconnect().catch(() => undefined))
    )
  }

  #spawn(id: string, webhookUrl: string | null): Session {
    const client = new WaClient(
      {
        store: this.#store,
        sessionId: id,
        connectTimeoutMs: 15_000,
        nodeQueryTimeoutMs: 30_000,
        markOnlineOnConnect: false,
        history: { enabled: false }
      },
      this.#logger
    )
    const session = new Session(id, client, webhookUrl)
    this.#sessions.set(id, session)
    client.connect().catch((error: unknown) => {
      session.status = 'close'
      session.lastError = error instanceof Error ? error.message : String(error)
    })
    return session
  }

  async #readRegistry(): Promise<RegistryEntry[]> {
    try {
      return JSON.parse(await readFile(this.#registryPath, 'utf8')) as RegistryEntry[]
    } catch {
      return []
    }
  }

  async #persist(): Promise<void> {
    const entries: RegistryEntry[] = this.list().map((session) => ({
      id: session.id,
      webhookUrl: session.webhookUrl
    }))
    await writeFile(this.#registryPath, JSON.stringify(entries, null, 2))
  }
}
