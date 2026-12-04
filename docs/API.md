# Referência da API

Base URL: `https://<api-id>.execute-api.<region>.amazonaws.com/kentouryukaipass-api`
(o stage é `kentouryukaipass-api`; a URL exata sai no output `kentouryukaipass-api-ApiGatewayUrl` do CDK).

Todas as requisições e respostas são JSON. Envie `Content-Type: application/json`.
Rotas autenticadas exigem `Authorization: <TOKEN_PREFIX><accessToken>` — o prefixo é configurável
por ambiente (`TOKEN_PREFIX`, tipicamente `Bearer `). O HTTP API entrega os headers em minúsculas;
os handlers leem `Authorization` e `authorization`.

CORS: o API Gateway responde o preflight e libera `GET`, `POST`, `OPTIONS` com os headers
`Content-Type` e `Authorization` para as origens em `WEB_ORIGIN` (lista separada por vírgula,
lida no `cdk deploy`).

Erro segue sempre o formato `{ "message": "<motivo>" }`, com exceção de `POST /users/signin`
em `429`, que inclui `lastTokenTime` e `retryAfter`.

## Rotas

| Método | Caminho | Auth |
| --- | --- | --- |
| POST | `/api/v1/users/signup` | pública |
| POST | `/api/v1/users/signin` | pública |
| POST | `/api/v1/users/auth` | pública |
| POST | `/api/v1/users/refresh-token` | pública (usa o refresh token no corpo) |
| GET | `/api/v1/users/me` | usuário |
| POST | `/api/v1/users/profile` | usuário |
| POST | `/api/v1/users/profile/photo` | usuário |
| POST | `/api/v1/users/pay-card` | usuário |
| GET | `/api/v1/admins/users/pending` | admin |
| GET | `/api/v1/admins/users` | admin |
| POST | `/api/v1/admins/approve` | admin |
| POST | `/api/v1/admins/users/card-status` | admin |
| POST | `/api/v1/mercado-pago/webhook` | pública (chamada pelo Mercado Pago) |
| GET | `/api/v1/mercado-pago/return` | pública (retorno do checkout → site) |
| GET | `/api/v1/cards/validate` | pública (QR Code da carteirinha) |

---

### POST `/api/v1/users/signup`

Cria o praticante com status `pending`.

```json
{ "name": "João", "lastName": "Silva", "email": "joao@exemplo.com" }
```

- `201` → `{ "userId": "uuid" }`
- `400` validação · `409` e-mail já cadastrado

---

### POST `/api/v1/users/signin`

Gera e envia por e-mail o código de acesso de 6 dígitos (válido por 10 minutos).
Funciona tanto para usuário quanto para administrador.

```json
{ "email": "joao@exemplo.com" }
```

- `200` → `{ "message": "Email verified successfully" }`
- `404` e-mail não encontrado
- `429` → `{ "reason": "Too many login attempts", "statusCode": 429, "lastTokenTime": "...", "retryAfter": "..." }`

---

### POST `/api/v1/users/auth`

Troca o código pelo par de tokens.

```json
{ "email": "joao@exemplo.com", "code": "123456" }
```

- `200` → `{ "accessToken": "...", "refreshToken": "..." }`
- `400` código fora do formato (exatamente 6 caracteres) · `401` código inválido, usado, expirado
  ou emitido para outro e-mail · `404` usuário não encontrado

O código só vale para o usuário/admin que o solicitou (`findValidToken` filtra por
`userId`/`adminId`).

---

### POST `/api/v1/users/refresh-token`

```json
{ "refreshToken": "..." }
```

- `200` → novo `{ "accessToken": "...", "refreshToken": "..." }`
- `401` token inválido/expirado · `403` usuário `pending` ou `rejected` · `404` não encontrado

---

### GET `/api/v1/users/me` — *requer token*

Dados do próprio praticante, para o site renderizar status e carteirinha. Admins não têm registro
em `users` e recebem `404`.

- `200` → todos os campos do usuário (`id`, `name`, `lastName`, `email`, `status`, `birthDate`,
  `city`, `cpf`, `phone`, `dojo`, `rank`, `sensei`, `photoUrl`, `cardId`, `paymentDetails`,
  `createdAt`, `updatedAt`) mais:

```json
{
  "validity": {
    "isValid": true,
    "reason": "valid",
    "paidAt": "2026-03-05T14:00:00.000Z",
    "validUntil": "2027-03-05T14:00:00.000Z"
  }
}
```

`reason`: `valid` · `expired` · `unpaid` · `not_approved`. Regra em `getCardValidity`.

- `401` token inválido · `404` usuário não encontrado

---

### GET `/api/v1/cards/validate?cardId=<cardId>` — *pública*

Usada pela página `/validar/:cardId` do site, aberta pelo QR Code do verso da carteirinha.
O `cardId` vai na query porque o roteador só casa caminhos exatos.

- `200`:

```json
{
  "cardId": "KTY-2026-9f1c2a3b-...",
  "isValid": true,
  "reason": "valid",
  "validUntil": "2027-03-05T14:00:00.000Z",
  "name": "João",
  "lastName": "Silva",
  "photoUrl": "https://...",
  "rank": "Preta",
  "dojo": "Dojo Central",
  "city": "São Paulo",
  "sensei": "Tanaka",
  "checkedAt": "2026-12-03T22:42:53.000Z"
}
```

Nunca retorna CPF, e-mail, telefone, data de nascimento, `status` ou `paymentDetails`.
Resposta com `Cache-Control: no-store`.

- `400` `cardId` ausente ou fora do formato `KTY-<ano>-<uuid>` · `404` carteirinha não encontrada

---

### POST `/api/v1/users/profile` — *requer token*

Completa o perfil e gera o `cardId` (só na primeira vez — depois ele é mantido, porque está
impresso no QR Code).

```json
{
  "birthDate": "1990-01-01",
  "city": "São Paulo",
  "cpf": "12345678900",
  "dojo": "Dojo Central",
  "rank": "Preta",
  "sensei": "Tanaka",
  "phone": "(11) 99999-9999",
  "photoUrl": "https://..."
}
```

Todos obrigatórios exceto `photoUrl`. `rank` é normalizado (aceita `"faixa preta"` → `"Preta"`);
valor desconhecido vira `undefined`. `phone` é gravado só com dígitos.

- `200` → `{ "message": "Created", "status": "pending", "sentToReview": true }`
- `400` validação · `401` token inválido · `404` usuário não encontrado

Status depois de salvar:

- `rejected` → volta para `pending` e grava `resubmittedAt` (o motivo da recusa anterior é
  mantido para o admin ver).
- `approved` → volta para `pending` **só** se mudou dado impresso na carteirinha:
  `birthDate`, `cpf`, `dojo`, `rank`, `sensei` ou `photoUrl` (comparação ignora formatação).
  Telefone e cidade não passam por nova análise.
- `pending` e `revoked` → mantêm o status.

---

### POST `/api/v1/users/profile/photo` — *requer token*

Devolve URL pré-assinada para upload direto no S3. Sem corpo.
A chave é nova a cada envio: `users/<userId>/profile-photo-<timestamp>.jpg` — a URL muda junto
com a foto (sem cache antigo, e a troca é detectada como alteração de dado impresso).

- `201` → `{ "photoUrl": "https://<bucket>.s3.amazonaws.com/users/<id>/profile-photo-<ts>.jpg", "uploadUrl": "https://..." }`
- `401` token inválido

O cliente faz `PUT` em `uploadUrl` com `Content-Type: image/jpeg`. A URL expira em 1 hora.

---

### POST `/api/v1/users/pay-card` — *requer token*

```json
{ "action": "generate-checkout" }
```

`action` aceita `create`, `generate-checkout` e `complete-payment`.
`create` e `generate-checkout` têm o mesmo efeito: geram a preferência de pagamento.

- `200` → `{ "checkoutUrl": "https://...", "sandBoxUrl": "https://..." }`
- `403` usuário `pending`, `rejected` ou `revoked` · `404` usuário não encontrado

Para `complete-payment` (normalmente só o webhook usa):

```json
{ "action": "complete-payment", "paymentStatus": "approved", "paymentId": "123456789" }
```

- `200` → `{ "message": "Payment confirmed successfully." }`, `"Payment not approved..."` ou `"Payment already processed."`

Pagamento aprovado grava `paymentDetails.paidAt` (agora) e `paymentDetails.validUntil`
(+12 meses).

Com `WEB_APP_URL` configurada, a preferência inclui `back_urls` para
`${WEB_APP_URL}/pagamento/retorno` e `auto_return: approved`.
- `400` `paymentStatus` ausente

---

### GET `/api/v1/admins/users/pending` — *requer admin*

Query: `limit` (1–100, padrão 50) e `offset` (padrão 0).

- `200` → `{ "users": [...], "total": 42, "limit": 50, "offset": 0 }`
- `401` token inválido · `403` token sem `isAdmin`

---

### POST `/api/v1/admins/approve` — *requer admin*

```json
{
  "userId": "uuid",
  "status": "rejected",
  "rejectionCategory": "photo",
  "rejectionNote": "Foto escura, envie outra de frente"
}
```

- `status`: `approved` ou `rejected`.
- `rejectionCategory` (obrigatório na recusa): `photo`, `data_mismatch`, `rank_mismatch`,
  `not_recognized` ou `other`.
- `rejectionNote` (até 500 caracteres): opcional, **obrigatório** quando a categoria é `other`.
  O praticante vê categoria e observação na tela (não há e-mail por enquanto).

Grava `reviewedBy` (id do admin, vindo do token) e `reviewedAt`. Aprovar limpa os campos de recusa.

- `200` → `{ "message": "User approved successfully" }` / `"User rejected successfully"`
- `400` validação ou motivo ausente · `403` token sem `isAdmin` · `404` usuário não encontrado
- `409` usuário não está `pending` (já decidido) · `422` aprovação com perfil incompleto
  (falta nascimento, CPF, dojo, graduação, Sensei ou foto)

---

### GET `/api/v1/admins/users` — *requer admin*

Lista todos os praticantes, em ordem alfabética, com a validade calculada.

Query: `status` (`pending` | `approved` | `rejected` | `revoked`, opcional), `search` (nome,
e-mail ou `cardId`, até 100 caracteres), `limit` (1–100, padrão 20) e `offset` (padrão 0).

- `200` → `{ "users": [{ ...perfil, "validity": { ... } }], "total": 47, "limit": 20, "offset": 0 }`
- `400` query inválida · `401` token inválido · `403` token sem `isAdmin`

---

### POST `/api/v1/admins/users/card-status` — *requer admin*

Cancela ou reativa a carteirinha (ex.: uso indevido em nome da federação).

```json
{ "userId": "uuid", "action": "revoke", "reason": "Uso indevido em evento não autorizado" }
```

- `revoke`: só para `approved`; `reason` obrigatório (10–500 caracteres). Status vira `revoked`,
  a validade vira `reason: "revoked"` na hora (inclusive na validação pública) e o pagamento
  não é mexido. O motivo fica em `rejectionNote` e o praticante o vê na tela.
- `reinstate`: só para `revoked`; volta para `approved` e limpa o motivo.

Os dois gravam `reviewedBy` e `reviewedAt`.

- `200` → `{ "message": "Card cancelled", "status": "revoked" }`
- `400` motivo curto/validação · `403` token sem `isAdmin` · `404` usuário não encontrado ·
  `409` status atual não permite a ação

---

### POST `/api/v1/mercado-pago/webhook`

Endpoint registrado como `notification_url` da preferência. Aceita o `paymentId` em
`body.data.id`, `?id=` ou `?data.id=`. Consulta o pagamento na API do Mercado Pago, resolve o
usuário por `metadata.userId`, `metadata.user_id` ou `external_reference`, e conclui o pagamento.

- `200` → `{ "message": "Payment synchronized successfully.", "result": {...} }`
- `400` sem identificador de pagamento ou sem usuário associado · `500` falha ao consultar
- `401` header `x-signature` ausente ou inválido · `500` `MERCADO_PAGO_WEBHOOK_SECRET` não configurado

A assinatura é verificada antes de qualquer processamento: HMAC-SHA256, com o secret do painel
do Mercado Pago, sobre o manifesto `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` (partes
ausentes são omitidas; `data.id` vem da query string, com fallback para `body.data.id`).

### GET `/api/v1/mercado-pago/return`

`back_url` do checkout. O Mercado Pago só faz o retorno automático (`auto_return`) para URL
`https` e descarta `localhost`, então o checkout volta para esta rota, que responde `302` para
`${WEB_APP_URL}/pagamento/retorno`. Repassa só `status`, `collection_status`, `payment_id`,
`collection_id`, `preference_id`, `merchant_order_id` e `payment_type`; o destino é sempre
`WEB_APP_URL` (sem open redirect). A URL desta rota é montada pelo `pay-card` a partir do
domínio e do stage da própria requisição.

- `302` → site · `500` `WEB_APP_URL` não configurado

## Mapeamento de status do Mercado Pago

| Status recebido | Status interno |
| --- | --- |
| `approved` | `approved` |
| `rejected`, `cancelled`, `refunded`, `charged_back` | `rejected` |
| `pending`, `in_process`, `in_mediation`, demais | `pending` |

## Respostas globais

| Código | Quando |
| --- | --- |
| `404 router not found` | Método + caminho não registrado em `src/index.ts` |
| `408 timeout` | Handler excedeu o tempo restante da Lambda menos 2s |
| `500` | Erro inesperado não tratado |

## Testando localmente

```bash
npm run lambda:local .vscode/payloads/create-user-payload.json
npm run lambda:create-user     # atalhos equivalentes no package.json
```
