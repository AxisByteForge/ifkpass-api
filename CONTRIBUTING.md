# Contribuindo

Obrigado por contribuir com o Kentouryukai Pass. Este guia cobre o fluxo de trabalho; as regras de código
estão em [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) e o funcionamento do sistema em
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Ambiente

Pré-requisitos: Node.js ≥ 24, npm ≥ 11, Docker (para o Postgres local) e credenciais AWS
se for mexer em infraestrutura.

```bash
npm install
cp .env.example .env     # preencha os valores
docker compose up -d     # sobe o Postgres local
npm run db:migrate       # aplica as migrations
npm test                 # confere que está tudo de pé
```

As chaves JWT são RSA em base64. Para gerar um par de desenvolvimento:

```bash
openssl genrsa -out private.pem 2048
openssl rsa -in private.pem -pubout -out public.pem
base64 -w0 private.pem   # → JWT_PRIVATE_KEY
base64 -w0 public.pem    # → JWT_PUBLIC_KEY
rm private.pem public.pem
```

Nunca commite `.env`, `.pem` ou chave em qualquer formato.

## Fluxo

1. Saia de `develop` atualizado: `git checkout develop && git pull`.
2. Crie a branch: `feat/listar-pendentes`, `fix/webhook-duplicado`, `docs/atualiza-readme`.
3. Implemente, com teste junto.
4. Rode a tríade antes de abrir o PR:

   ```bash
   npm run lint && npm test && npm run build:prod
   ```

   `build:prod` executa `tsc --noEmit` — é o único passo com type-check completo.
5. Abra o PR para `develop`. `main` só recebe merge vindo de `develop`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add endpoint to list pending users
fix: prevent duplicate payment processing on webhook retry
refactor: extract belt category helper
docs: update API reference
test: cover discount deadline edge cases
chore: bump drizzle-orm
```

Um assunto por commit. Mudança de schema Drizzle vai no mesmo commit que a migration gerada.

## Checklist do PR

- [ ] `npm run lint`, `npm test` e `npm run build:prod` passam.
- [ ] Rota nova foi registrada na tabela de `src/index.ts`.
- [ ] Service novo tem `.spec.ts` cobrindo sucesso e cada caminho de erro.
- [ ] Variável de ambiente nova foi adicionada ao `environment` em
      `iac/stacks/kentouryukaipass-api-stack.ts` **e** ao `.env.example`.
- [ ] Mudança de schema tem migration commitada em `drizzle/migrations/`.
- [ ] Endpoint novo ou alterado está em `docs/API.md`.
- [ ] Mudança de regra de negócio (valor, prazo, faixa) está em `docs/PRD.md`.
- [ ] Decisão com consequência duradoura virou uma ADR em `docs/DECISIONS.md`.
- [ ] Nenhum segredo, token ou dado pessoal real no diff.

## Testando localmente

```bash
npm run lambda:local .vscode/payloads/create-user-payload.json
```

Há atalhos prontos no `package.json` (`npm run lambda:create-user`, `lambda:authenticate`,
`lambda:pay-card`, `lambda:mercado-pago-webhook`, entre outros). Payloads de exemplo em
`.vscode/payloads/` — adicione um quando criar uma rota.

## Revisão

- PR pequeno e com um propósito só é revisado mais rápido.
- Descreva **o que muda para quem consome a API**, não apenas o que mudou no código.
- Mudança de infraestrutura: cole a saída de `npm run cdk:diff` na descrição.
- Comentário de revisão é sobre o código, não sobre quem escreveu.

## Deploy

Só a partir de `main`, após o merge do PR:

```bash
npm run cdk:diff      # confira o que vai mudar
npm run cdk:deploy    # roda build:prod e sobe o stack
```

Não existe pipeline automatizado ainda — ver `docs/TASKS.md`.

## Documentação

Este repositório já teve documentação descrevendo uma arquitetura que não existia mais, o que
levou a código gerado sobre premissas erradas. Documentação que descreve comportamento é
atualizada **no mesmo PR** que muda o comportamento.

| Arquivo | Assunto |
| --- | --- |
| `README.md` | Porta de entrada: o que é, como rodar |
| `CLAUDE.md` / `AGENTS.md` | Instruções para agentes de IA (mesmo arquivo, via symlink) |
| `docs/ARCHITECTURE.md` | Como o sistema funciona por dentro |
| `docs/CONVENTIONS.md` | Padrões de código |
| `docs/PRD.md` | Produto e regras de negócio |
| `docs/API.md` | Contrato dos endpoints |
| `docs/DECISIONS.md` | ADRs |
| `docs/TASKS.md` | Backlog e dívidas conhecidas |

## Trabalhando com IA

Agentes leem `CLAUDE.md` automaticamente. Ao usar um, revise o diff como revisaria o de qualquer
pessoa — especialmente em autenticação, pagamento e migration. Código gerado que contraria
`docs/CONVENTIONS.md` deve ser ajustado antes do commit, não depois.
