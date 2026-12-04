import { timingSafeEqual } from 'node:crypto';

/**
 * Códigos de login fixos para a fase de testes — TEMPORÁRIO, enquanto o
 * envio de e-mail (Resend) não funciona para todos os endereços.
 *
 * Praticantes: TEST_LOGIN_CODE + TEST_LOGIN_EMAILS
 * Admins:      TEST_ADMIN_LOGIN_CODE + TEST_ADMIN_LOGIN_EMAILS
 *
 * - *_CODE: o código (6 dígitos). Vazio/ausente = desligado.
 * - *_EMAILS: `*` = qualquer conta daquele tipo, ou e-mails separados por
 *   vírgula. Vazio/ausente = desligado.
 *
 * Os códigos são separados: o de praticante nunca abre conta de admin.
 * Para desligar: esvazie as variáveis e faça o deploy.
 */
export const isTestLogin = (
  email: string,
  code: string,
  kind: 'user' | 'admin' = 'user',
  env: NodeJS.ProcessEnv = process.env
): boolean => {
  const prefix = kind === 'admin' ? 'TEST_ADMIN_LOGIN' : 'TEST_LOGIN';
  const testCode = env[`${prefix}_CODE`]?.trim() ?? '';
  if (!/^\d{6}$/.test(testCode)) return false;

  const allowed = (env[`${prefix}_EMAILS`] ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  const anyone = allowed.includes('*');
  if (!anyone && !allowed.includes(email.trim().toLowerCase())) return false;

  const given = Buffer.from(code);
  const expected = Buffer.from(testCode);
  return given.length === expected.length && timingSafeEqual(given, expected);
};
