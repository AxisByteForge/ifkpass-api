# Convenções de código

Padrões extraídos do código existente. Seguir isto mantém o repositório previsível para pessoas e agentes.

## Estrutura de pastas

```
src/
├─ handlers/<rota-kebab>/index.ts            camada HTTP
├─ services/<caso-kebab>/
│  ├─ <caso>.service.ts                      regra de negócio
│  ├─ <caso>.service.interface.ts            tipos de entrada/saída
│  └─ <caso>.service.spec.ts                 testes
├─ infra/<integração>/<nome>.service.ts      adapters externos
└─ shared/{types,utils,lib}/
```

Nomes de pasta em `kebab-case`. Um caso de uso por pasta.

> Exceção existente: `src/services/signin/signin-service.ts` usa hífen em vez de ponto.
> É legado; **não replique** em código novo.

## Erros: `Either`, nunca `throw`

Regra de negócio não lança exceção. O service devolve `Either<Failure, T>`:

```ts
import { left, right } from '@/shared/types/either';

if (!user) {
  return left({ reason: 'User not found', statusCode: 404 });
}

return right({ message: 'Created' });
```

O handler desembrulha sempre no mesmo formato:

```ts
if (result.isLeft()) {
  const { reason, statusCode } = result.value;
  return { statusCode, body: JSON.stringify({ message: reason }) };
}
```

`throw` fica reservado a falha realmente inesperada (rede, bug) — o `try/catch` de `src/index.ts`
converte em `500`.

### Status codes em uso

| Código | Quando |
| --- | --- |
| 400 | Validação Zod, parâmetro obrigatório ausente |
| 401 | Token ausente, inválido ou expirado; código de login incorreto |
| 403 | Usuário `pending`/`rejected`; rota de admin sem `isAdmin` |
| 404 | Usuário/admin inexistente; rota não mapeada |
| 409 | E-mail já cadastrado |
| 429 | Rate limit de envio de código |
| 408 | Timeout interno da Lambda |
| 500 | Erro inesperado |

## Validação com Zod

Schema declarado no topo do handler, nunca dentro do service:

```ts
const schema = z.object({
  action: z.enum(['create', 'generate-checkout', 'complete-payment']),
  paymentId: z.string().optional()
});

const body = schema.parse(JSON.parse(event.body || '{}'));
```

Query string usa `z.coerce` com default:

```ts
const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0)
});
```

`ZodError` é sempre traduzido por `mapZodErrorToFailure`, nunca propagado cru.

## Autenticação no handler

Rota autenticada começa assim, antes de qualquer outra coisa:

```ts
const headers = event.headers as Partial<RequestHeaders>;
const tokenResult = verifyToken(headers.Authorization ?? '');

if (tokenResult.isLeft()) {
  const { reason, statusCode } = tokenResult.value;
  return { statusCode, body: JSON.stringify({ message: reason }) };
}

const token = tokenResult.value;
```

Rota de admin acrescenta:

```ts
if (!token.isAdmin) {
  return {
    statusCode: 403,
    body: JSON.stringify({ message: 'Administrator required to ...' })
  };
}
```

## Receita: adicionar uma rota

1. `src/services/<caso>/<caso>.service.interface.ts` — tipos de request e response:

   ```ts
   export interface MeuCasoServiceRequest { userId: string; }
   export type MeuCasoUseCaseResponse = Either<Failure, { message: string }>;
   ```

2. `src/services/<caso>/<caso>.service.ts` — regra de negócio retornando `Either`.
3. `src/services/<caso>/<caso>.service.spec.ts` — testes cobrindo sucesso e cada `left`.
4. `src/handlers/<rota>/index.ts` — token → Zod → service → `Either` → HTTP.
5. **`src/index.ts` — registre a rota na tabela.** Sem este passo a rota responde 404.
6. Opcional: payload de exemplo em `.vscode/payloads/` e atalho no `package.json`.
7. Documente o endpoint em `docs/API.md`.

## Testes

- Arquivo `*.spec.ts` ao lado do código. Vitest com `globals: true`.
- Sempre mocke o banco, mesmo que o teste não use:

  ```ts
  vi.mock('@/shared/lib/db', () => ({ db: {} }));
  vi.mock('@/infra/database/repository/user/user-db.service');
  ```

- `vi.clearAllMocks()` em `beforeEach`.
- Asserções sobre `Either` usam o type guard para estreitar o tipo:

  ```ts
  expect(result.isLeft()).toBe(true);
  if (result.isLeft()) {
    expect(result.value.statusCode).toBe(404);
  }
  ```

- `describe` aninhado por grupo de comportamento ("User Validation", "Payment Creation").
- Cobertura mede apenas `src/services/` e `src/shared/`; `infra` e `handlers` estão excluídos
  por serem majoritariamente I/O.

## Estilo

Definido em `biome.json` — rode `npm run lint` e não discuta com o formatador:

- Aspas simples, ponto e vírgula sempre, **sem trailing comma**.
- Indentação de 2 espaços, largura máxima 80, fim de linha LF.
- Parênteses sempre em arrow functions.

Convenções de nomenclatura no código:

- Funções e variáveis em `camelCase`; tipos e interfaces em `PascalCase`.
- Constantes de módulo em `SCREAMING_SNAKE_CASE` (`DISCOUNT_DEADLINE`, `KARATE_RANKS`).
- Prefira `export const fn = ...` ou `function` com `export { fn }` no fim — ambos os estilos
  existem; mantenha o do arquivo que você está editando.
- Imports internos sempre com `@/` (`import { db } from '@/shared/lib/db'`).

`noExplicitAny` está desligado no Biome, mas `any` novo precisa de justificativa — o TypeScript
está em `strict`.

## Banco de dados

- Schema é a fonte de verdade: edite `src/infra/database/schemas/tables/`, depois
  `npm run db:generate` e commite a migration gerada em `drizzle/migrations/`.
- **Nunca** edite uma migration já commitada.
- Colunas em `snake_case` (configurado via `casing: 'snake_case'`), propriedades TS em `camelCase`.
- Acesso ao banco só pelo repositório em `src/infra/database/repository/`; service não monta query.
- O repositório converte para os tipos `*DbData`: datas como string ISO, ausência como `undefined`.

## Segurança

- Segredo só por variável de ambiente, e toda variável nova precisa entrar também no
  `environment` de `iac/stacks/kentouryukaipass-api-stack.ts`.
- Dado sensível não vai para log — use `logger`, que redige `password` e afins.
- Qualquer campo sensível novo deve ser adicionado a `SENSITIVE_KEYS` em `src/shared/utils/logger.ts`.
- Não devolva mensagem de erro de serviço externo direto ao cliente sem revisar o conteúdo.

## Commits

Conventional Commits, em português ou inglês (o histórico usa inglês):

```
feat: add endpoint to list pending users
fix: prevent duplicate payment processing on webhook retry
refactor: extract belt category helper to karate-utils
docs: update architecture after Postgres migration
test: cover discount deadline edge cases
chore: bump drizzle-orm to 0.45.1
```

Um assunto por commit. Alteração de schema vai junto com a migration correspondente.
