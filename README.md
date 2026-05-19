# zapo-api

API REST sobre o [`zapo-js`](https://github.com/vinikjkkj/zapo) — runtime TypeScript do protocolo WhatsApp Web. Suporta múltiplas sessões, conexão via QR ou código de pareamento, envio de mensagens (texto e mídia) e entrega de mensagens recebidas via webhook.

## Stack

Fastify 5 · TypeBox · TypeScript · `zapo-js` + `@zapo-js/store-sqlite` (persistência SQLite).

## Setup

```bash
npm install
cp .env.example .env   # defina API_KEY
npm run dev            # desenvolvimento (tsx watch)
npm run build && npm start   # produção
```

| Variável   | Padrão     | Descrição                          |
| ---------- | ---------- | ---------------------------------- |
| `API_KEY`  | —          | Obrigatória. Header `X-API-Key`.   |
| `HOST`     | `0.0.0.0`  | Host de bind.                      |
| `PORT`     | `3000`     | Porta HTTP.                        |
| `DATA_DIR` | `.data`    | SQLite + registro de sessões.      |
| `LOG_LEVEL`| `info`     | Nível de log.                      |

Todas as rotas (exceto `GET /health`) exigem o header `X-API-Key`.

## Endpoints

| Método   | Rota                          | Descrição                                  |
| -------- | ----------------------------- | ------------------------------------------ |
| `GET`    | `/health`                     | Healthcheck (sem autenticação).            |
| `POST`   | `/sessions`                   | Cria e conecta uma sessão.                 |
| `GET`    | `/sessions`                   | Lista as sessões.                          |
| `GET`    | `/sessions/:id`               | Estado da sessão.                          |
| `GET`    | `/sessions/:id/qr`            | QR atual (string + PNG data URL).          |
| `POST`   | `/sessions/:id/pairing-code`  | Código de pareamento por telefone.         |
| `DELETE` | `/sessions/:id`               | Faz logout e remove a sessão.              |
| `POST`   | `/sessions/:id/messages`      | Envia mensagem (texto ou mídia).           |

## Fluxo de conexão

```bash
# 1. cria a sessão (id e webhookUrl são opcionais)
curl -X POST localhost:3000/sessions -H 'X-API-Key: SUA_KEY' \
  -H 'content-type: application/json' \
  -d '{"id":"minha-sessao","webhookUrl":"https://exemplo.com/hook"}'

# 2a. autentica escaneando o QR (qrImage é um data URL pronto para <img>)
curl localhost:3000/sessions/minha-sessao/qr -H 'X-API-Key: SUA_KEY'

# 2b. ou autentica por código de pareamento
curl -X POST localhost:3000/sessions/minha-sessao/pairing-code -H 'X-API-Key: SUA_KEY' \
  -H 'content-type: application/json' -d '{"phoneNumber":"5511999999999"}'

# 3. confere o estado: status vira "open" quando conectada
curl localhost:3000/sessions/minha-sessao -H 'X-API-Key: SUA_KEY'
```

`status` evolui por `connecting` → `qr` → `open` (ou `close`). As credenciais ficam em `DATA_DIR`, então sessões já autenticadas reconectam sozinhas ao reiniciar.

## Envio de mensagens

Texto:

```bash
curl -X POST localhost:3000/sessions/minha-sessao/messages -H 'X-API-Key: SUA_KEY' \
  -H 'content-type: application/json' \
  -d '{"to":"5511999999999","text":"olá!"}'
```

Mídia (`media` aceita URL `http(s)`, data URI ou base64):

```bash
curl -X POST localhost:3000/sessions/minha-sessao/messages -H 'X-API-Key: SUA_KEY' \
  -H 'content-type: application/json' \
  -d '{"to":"5511999999999","type":"image","media":"https://picsum.photos/600","caption":"foto"}'
```

`type` pode ser `image`, `video`, `audio` ou `document`. `to` aceita número puro (vira `@s.whatsapp.net`) ou JID completo (ex.: grupos `...@g.us`). A resposta é `{ "id": "<id-da-mensagem>" }`.

## Webhook de mensagens recebidas

Se a sessão for criada com `webhookUrl`, cada mensagem recebida gera um `POST` JSON:

```json
{
  "sessionId": "minha-sessao",
  "chatJid": "5511999999999@s.whatsapp.net",
  "senderJid": "5511999999999@s.whatsapp.net",
  "isGroup": false,
  "timestamp": 1716100000,
  "type": "conversation",
  "text": "olá!"
}
```
