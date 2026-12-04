<div align="center">

# Kentouryukai Pass — API

**Carteirinha digital dos praticantes de karatê da Kentouryukai.**

API serverless em TypeScript que cobre cadastro, login sem senha, perfil do praticante,
aprovação por administradores e pagamento da anuidade.

[![Node](https://img.shields.io/badge/node-%E2%89%A524-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/typescript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![AWS Lambda](https://img.shields.io/badge/AWS-Lambda-FF9900?logo=awslambda&logoColor=white)](https://aws.amazon.com/lambda/)
[![PostgreSQL](https://img.shields.io/badge/postgres-15-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Biome](https://img.shields.io/badge/biome-2.3-60A5FA?logo=biome&logoColor=white)](https://biomejs.dev)

</div>

---

## Como funciona

O praticante se cadastra, faz login com um código de 6 dígitos recebido por e-mail, completa o
perfil (faixa, dojo, sensei, foto) e aguarda a aprovação de um administrador. Aprovado, paga a
anuidade pelo Mercado Pago e passa a ter a carteirinha ativa — identificada por um `cardId` do ano.

Regras completas de produto em [`docs/PRD.md`](docs/PRD.md).

## Stack

| Camada | Tecnologia |
| --- | --- |
| Runtime | Node.js ≥ 24 · TypeScript · bundle via `tsup` |
| Compute | Uma AWS Lambda atrás de API Gateway (proxy) |
| Banco | PostgreSQL + Drizzle ORM |
| Autenticação | JWT RS256 próprio, login por código de e-mail (sem senha) |
| E-mail | Resend |
| Arquivos | Amazon S3 (upload por URL pré-assinada) |
| Pagamento | Mercado Pago Checkout Pro |
| Infraestrutura | AWS CDK (`iac/`) |
| Testes | Vitest |
| Lint e formatação | Biome |

## Começando

Pré-requisitos: Node.js ≥ 24, npm ≥ 11 e Docker.

```bash
git clone git@github.com:AxisByteForge/kentouryukaipass-api.git
cd kentouryukaipass-api
npm install

cp .env.example .env        # preencha os valores (o arquivo explica cada um)
docker compose up -d        # Postgres local
npm run db:migrate          # aplica as migrations
npm test                    # confere que está tudo de pé
```

Para invocar a Lambda localmente, com os payloads de exemplo em `.vscode/payloads/`:

```bash
npm run lambda:create-user
npm run lambda:local .vscode/payloads/pay-card-payload.json
```

## Estrutura

```
src/
├─ index.ts        tabela de rotas, timeout guard e log
├─ handlers/       camada HTTP: Zod, JWT, tradução Either → resposta
├─ services/       regra de negócio, retorna Either<Failure, T>
├─ infra/          Postgres, S3, Resend, Mercado Pago, JWT
└─ shared/         Either, Failure, utils e configuração
iac/               stacks AWS CDK
drizzle/           migrations geradas
scripts/           runner da Lambda local
docs/              arquitetura, convenções, produto, API, decisões, backlog
```

A dependência vai só em um sentido: `handlers → services → infra`. Handler não tem regra de
negócio; service não conhece `APIGatewayProxyEvent`.

## Endpoints

| Método | Caminho | Acesso |
| --- | --- | --- |
| POST | `/api/v1/users/signup` | pública |
| POST | `/api/v1/users/signin` | pública |
| POST | `/api/v1/users/auth` | pública |
| POST | `/api/v1/users/refresh-token` | pública |
| GET | `/api/v1/users/me` | usuário |
| POST | `/api/v1/users/profile` | usuário |
| POST | `/api/v1/users/profile/photo` | usuário |
| POST | `/api/v1/users/pay-card` | usuário |
| GET | `/api/v1/admins/users/pending` | admin |
| POST | `/api/v1/admins/approve` | admin |
| POST | `/api/v1/mercado-pago/webhook` | Mercado Pago |
| GET | `/api/v1/mercado-pago/return` | pública (retorno do checkout) |
| GET | `/api/v1/cards/validate` | pública (QR Code) |

Contrato detalhado — request, response e status — em [`docs/API.md`](docs/API.md).

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm test` | Roda a suíte (Vitest) |
| `npm run test:coverage` | Cobertura de `services` e `shared` |
| `npm run lint` | Formata e corrige com Biome |
| `npm run build:prod` | Build de produção + `tsc --noEmit` (type-check completo) |
| `npm run db:generate` | Gera migration a partir dos schemas |
| `npm run db:migrate` | Aplica as migrations |
| `npm run db:studio` | Abre o Drizzle Studio |
| `npm run lambda:local <payload>` | Invoca a Lambda localmente |
| `npm run cdk:diff` | Mostra o que mudaria na infraestrutura |
| `npm run cdk:deploy` | Build de produção e deploy do stack |

Antes de abrir um PR: `npm run lint && npm test && npm run build:prod`.

## Deploy

```bash
npm run cdk:diff      # confira a mudança
npm run cdk:deploy    # build:prod + deploy
```

Credenciais AWS configuradas e `.env` preenchido são pré-requisito — as variáveis são repassadas
à Lambda por `iac/stacks/kentouryukaipass-api-stack.ts`. Não há pipeline automatizado ainda.

## Documentação

| Arquivo | Assunto |
| --- | --- |
| [`CLAUDE.md`](CLAUDE.md) | Instruções para agentes de IA (`AGENTS.md` é o mesmo arquivo) |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Como o sistema funciona por dentro |
| [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) | Padrões de código e receita de rota nova |
| [`docs/PRD.md`](docs/PRD.md) | Produto e regras de negócio |
| [`docs/API.md`](docs/API.md) | Contrato dos endpoints |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Registro de decisões técnicas (ADRs) |
| [`docs/TASKS.md`](docs/TASKS.md) | Backlog e dívidas conhecidas |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Fluxo de trabalho e checklist de PR |
| [`SECURITY.md`](SECURITY.md) | Como reportar vulnerabilidade |
| [`README-CDK.md`](README-CDK.md) | Histórico da migração Serverless → CDK |

## Contribuindo

Branch de trabalho é `develop`; PRs vão de `develop` para `main`. Commits em
[Conventional Commits](https://www.conventionalcommits.org/). Detalhes em
[`CONTRIBUTING.md`](CONTRIBUTING.md).

---

<div align="center">
Feito com 🥋 pelo time Kentouryukai Pass
</div>
