// Segredos de produção: SSM Parameter Store (SecureString, camada Standard —
// grátis, até 4 KB por valor), em SECRETS_PATH + NOME. A Lambda lê todos na
// partida (src/infra/secrets/load-secrets.ts). NÃO entram nas variáveis de
// ambiente da Lambda nem no template do CloudFormation.
//
// Cadastrar/atualizar a partir do .env: npm run secrets:push [-- NOME ...]
// Ou à mão no console: Systems Manager → Parameter Store → SecureString.
// Mudou um segredo? A Lambda só relê ao reiniciar: npm run secrets:reload
export const SECRETS_PATH = '/kentouryukaipass/prod/';

export const SECRET_NAMES = [
  'DATABASE_URL',
  'JWT_PRIVATE_KEY',
  'JWT_PUBLIC_KEY',
  'RESEND_API_KEY',
  'MERCADO_PAGO_ACCESS_TOKEN',
  'MERCADO_PAGO_WEBHOOK_SECRET',
  // TEMPORÁRIO (fase de testes): para desligar, apague o parâmetro
  'TEST_LOGIN_CODE',
  'TEST_ADMIN_LOGIN_CODE'
] as const;
