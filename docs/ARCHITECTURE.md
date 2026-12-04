# Arquitetura

> Fonte: leitura do código em `src/` e `iac/`. Ao divergir, o código vence — e este arquivo deve ser corrigido.

## Visão geral

O Kentouryukai Pass é um **monólito serverless**: uma única função Lambda recebe todo o tráfego de um
API Gateway configurado em modo proxy, e roteia internamente por método + path.

```
Cliente (app/web)
      │  HTTPS
      ▼
API Gateway  (HttpApi, rota $default, stage "kentouryukaipass-api")
      │
      ▼
Lambda "kentouryukaipass-api"  (Node.js 24, 1024 MB, handler index.handler)
      │
      ├── src/index.ts ........ tabela de rotas + timeout guard + log
      │
      ├── src/handlers/ ....... camada HTTP
      ├── src/services/ ....... regra de negócio
      ├── src/infra/ .......... adapters externos
      └── src/shared/ ......... Either, Failure, utils, config
                │
                ├──▶ PostgreSQL (Drizzle ORM)
                ├──▶ Amazon S3 (upload de foto via URL pré-assinada)
                ├──▶ Resend (e-mail do código de login)
                └──▶ Mercado Pago (Checkout Pro + webhook)
```

Por que Lambda única: reduz cold start agregado, simplifica o deploy (um artefato, um stack) e
mantém o custo próximo de zero no volume atual. O preço é que todo deploy afeta todas as rotas.

## Camadas

### `src/index.ts` — roteador

Mantém um objeto `routes[httpMethod][path]`. Responsabilidades:

- Resolver o handler; `404 { message: 'router not found' }` quando não há rota.
- Correr o handler contra um timeout: `Promise.race` com `getRemainingTimeInMillis() - 2000`,
  devolvendo `408 { message: 'timeout' }` se estourar.
- Logar request/response via `logger`.
- Capturar erro inesperado e devolver `500`. Erro de negócio **não** chega aqui — vem como `Either`.

### `src/handlers/<rota>/index.ts` — camada HTTP

Única camada que conhece `APIGatewayProxyEvent`/`APIGatewayProxyResult`. Faz, nesta ordem:

1. Verificação de token quando a rota é autenticada (`verifyToken(headers.Authorization)`).
2. Checagem de papel quando a rota é de admin (`token.isAdmin`, senão `403`).
3. Validação do payload com Zod.
4. Chamada do service.
5. Tradução do `Either` em resposta HTTP.
6. `catch` que trata apenas `ZodError` (via `mapZodErrorToFailure`) e repropaga o resto.

### `src/services/<caso>/` — regra de negócio

Função pura em relação a HTTP: recebe um objeto tipado, devolve `Promise<Either<Failure, T>>`.
Cada pasta tem `*.service.ts`, `*.service.interface.ts` (tipos de request/response) e `*.service.spec.ts`.

Não importa nada de `aws-lambda` nem lê `event`. É o que torna os testes simples: mocka-se o
repositório e o adapter externo, e o service roda em memória.

### `src/infra/` — adapters

| Módulo | Papel |
| --- | --- |
| `database/schemas/tables/` | Definição Drizzle das tabelas (`users`, `admins`, `auth_tokens`) |
| `database/repository/` | Funções de acesso a dados por agregado, retornando tipos `*DbData` |
| `jwt/jwt.service.ts` | Assina e verifica JWT RS256; chaves vêm em base64 do ambiente |
| `mail/resend.service.ts` | Envia o código de verificação com template HTML inline |
| `storage/s3.service.ts` | Gera URL pré-assinada de upload (1h, `image/jpeg`) |
| `mercado-pago/` | Cria preferência de checkout e consulta pagamento via REST |

O repositório converte linhas do Drizzle para interfaces próprias (`UserDbData`), isolando os
services do formato do ORM — datas viram string ISO, `null` vira `undefined`.

### `src/shared/`

- `types/either.ts` — `Left`/`Right` com type guards `isLeft()`/`isRight()`.
- `types/failure.type.ts` — `{ reason: string; statusCode: number }`.
- `utils/` — logger com redação de campos sensíveis, geração de código, normalização de telefone
  e faixa, cálculo de prazo de desconto, mapeamento de status do Mercado Pago.
- `lib/db/` — instância única do Drizzle (criada no load do módulo, reaproveitada entre invocações).
- `lib/config/karate-ranks.ts` — faixas válidas e categorias de cinto.

## Modelo de dados

```
users                              admins
──────────────────────────         ──────────────────────────
id            uuid PK              id         uuid PK
email         varchar UNIQUE       email      varchar UNIQUE
name, lastName                     name, lastName
cpf, phone                         cpf, phone
birthDate, city, dojo,             createdAt
rank, sensei, photoUrl
cardId        varchar
paymentDetails jsonb
status        varchar  ← pending | approved | rejected
createdAt, updatedAt

auth_tokens
──────────────────────────
id         uuid PK
userId     uuid → users.id   (ON DELETE CASCADE)
adminId    uuid → admins.id  (ON DELETE CASCADE)
token      text              ← código de 6 dígitos
type       text              ← 'login_code'
expiresAt  timestamp         ← +10 min
used       boolean
createdAt  timestamp
```

Índices: `users_email_idx` (único), `users_status_idx`, `users_created_at_idx`,
`admins_email_idx` (único), `admins_created_at_idx`.

`paymentDetails` é um `jsonb` intencionalmente flexível:
`{ alreadyPaid, status, preferenceId, paymentId, amount, currency, discountApplied, beltCategory, rank, cardId, updatedAt }`.
O contrato está em `UserDbData` (`src/infra/database/repository/user/user-db.interface.ts`).

**Usuário e administrador são tabelas separadas.** Não há papel dentro de `users`; o login
consulta `admins` primeiro e cai para `users` se não encontrar.

## Fluxo de autenticação (passwordless)

```
1. POST /api/v1/users/signup   → cria usuário com status "pending"
2. POST /api/v1/users/signin   → acha em admins ou users
                                 ├─ rate limit: ≥2 códigos no último minuto → 429
                                 ├─ invalida códigos anteriores
                                 ├─ gera código de 6 dígitos (crypto.randomInt)
                                 └─ grava em auth_tokens (10 min) + envia por e-mail (Resend)
3. POST /api/v1/users/auth     → { email, code } → valida código
                                 └─ emite accessToken + refreshToken (RS256)
4. POST /api/v1/users/refresh-token → novo par, revalidando status do usuário
```

Não existe senha em lugar nenhum do sistema. O `accessToken` carrega `{ id, email, isAdmin? }`;
`isAdmin` só é incluído para administradores, e é o que `approve-user` e `list-pending-users` checam.

`verifyToken` separa o prefixo do header usando `TOKEN_PREFIX` (ex.: `"Bearer "`) e aceita o
token cru como fallback.

## Fluxo de pagamento

```
POST /api/v1/users/pay-card { action: "generate-checkout" | "create" }
  ├─ bloqueia usuário com status pending (403) ou rejected (403)
  ├─ computa valor: faixa Preta → 85 com desconto / 105 sem
  │                 demais     → 55 com desconto / 85 sem
  │                 desconto vale até 08/03 do ano corrente (DISCOUNT_DEADLINE)
  ├─ cria preferência no Mercado Pago (idempotencyKey = cardId do usuário)
  ├─ grava paymentDetails com status "pending"
  └─ devolve checkoutUrl + sandBoxUrl

Mercado Pago → POST /api/v1/mercado-pago/webhook
  ├─ extrai paymentId de body.data.id, query.id ou query["data.id"]
  ├─ consulta GET /v1/payments/{id} e mapeia o status (mapStatus)
  ├─ recupera userId de metadata.userId / metadata.user_id / external_reference
  └─ chama payCard({ action: "complete-payment" }) → atualiza alreadyPaid
```

`complete-payment` é idempotente: se `paymentId` e `status` já batem com o armazenado, responde
"Payment already processed." sem escrever de novo — proteção contra reentrega do webhook.

## Infraestrutura (CDK)

`iac/app.ts` instancia `KentouryukaipassApiStack` com conta/região de `CDK_DEFAULT_*`.
O stack (`iac/stacks/kentouryukaipass-api-stack.ts`) cria:

- **IAM Role** `kentouryukaipass-api-role` com `AWSLambdaBasicExecutionRole` mais uma policy inline ampla.
- **LogGroup** `/aws/lambda/kentouryukaipass-api`, retenção de 1 semana, destruído com o stack.
- **Lambda** `kentouryukaipass-api`: Node 24, x86_64, 1024 MB, timeout 900s, `retryAttempts: 0`,
  código lido de `dist/` (por isso `cdk:deploy` roda `build:prod` antes).
- **API Gateway** `HttpApi` com integração Lambda proxy em rota catch-all (`$default`),
  `payloadFormatVersion: VERSION_1_0` (mesmo formato de evento que a REST API antiga — nenhum
  handler precisou mudar), stage nomeado `kentouryukaipass-api` com `autoDeploy: true`.
- Outputs: nome e ARN da função, ARN da role e URL do API Gateway.

O bundle `tsup` embute todas as dependências (`noExternal: [/.*/]`) exceto `@aws-sdk/*`, que já
existe no runtime da Lambda. Formato CJS, target node24.

## Limitações atuais

- **Deploy é tudo-ou-nada.** Uma rota quebrada derruba o artefato inteiro.
- **Sem VPC.** A Lambda acessa o Postgres pela internet; exige banco com endpoint público.
- **Conexão por invocação.** `postgres-js` abre a conexão no load do módulo; sem pooler externo
  (PgBouncer/RDS Proxy), concorrência alta esgota conexões.
- **Role IAM ampla demais** — inclui permissões para serviços que o projeto não usa mais
  (DynamoDB, Rekognition, Textract, Bedrock, Cognito, Step Functions).
- **Timeout do CDK (900s) não corresponde ao limite real do API Gateway (29s).**
- **Sem CI**: lint, teste e build dependem de disciplina local.

Itens acompanhados em `docs/TASKS.md`; decisões registradas em `docs/DECISIONS.md`.
