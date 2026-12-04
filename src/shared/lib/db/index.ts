import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@/infra/database/schemas/index';

const createDb = () =>
  drizzle(postgres(process.env.DATABASE_URL ?? ''), { schema });

export type Database = ReturnType<typeof createDb>;

let instance: Database | undefined;

// Conexão criada no primeiro uso, não na importação: em produção a
// DATABASE_URL vem do Parameter Store (loadSecrets) e só existe depois que o
// handler começa a rodar.
export const getDb = (): Database => {
  instance ??= createDb();
  return instance;
};

export const db = new Proxy({} as Database, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === 'function' ? value.bind(real) : value;
  }
});
