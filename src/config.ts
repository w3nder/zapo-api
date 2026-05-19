import { resolve } from 'node:path'

const requireEnv = (name: string): string => {
  const value = process.env[name]
  if (!value) throw new Error(`missing required env var: ${name}`)
  return value
}

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 3000),
  apiKey: requireEnv('API_KEY'),
  dataDir: resolve(process.env.DATA_DIR ?? '.data'),
  logLevel: process.env.LOG_LEVEL ?? 'info'
} as const
