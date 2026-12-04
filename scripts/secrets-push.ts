// Copia os segredos do .env para o Parameter Store (SecureString).
//   npm run secrets:push                      → todos de iac/secrets.ts
//   npm run secrets:push -- RESEND_API_KEY    → só os nomes informados
// Nunca imprime valores. Vazio no .env = pulado (não apaga nada).
import 'dotenv/config';
import { PutParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { SECRET_NAMES, SECRETS_PATH } from '../iac/secrets';

const only = process.argv.slice(2);
const unknown = only.filter(
  (n) => !(SECRET_NAMES as readonly string[]).includes(n)
);
if (unknown.length) {
  console.error(`Fora da lista de iac/secrets.ts: ${unknown.join(', ')}`);
  process.exit(1);
}

const client = new SSMClient({ region: process.env.REGION || 'us-east-1' });
const names = only.length ? only : [...SECRET_NAMES];

for (const name of names) {
  const value = process.env[name];
  if (!value) {
    console.log(`  ${name}: vazio no .env, pulado`);
    continue;
  }
  await client.send(
    new PutParameterCommand({
      Name: `${SECRETS_PATH}${name}`,
      Value: value,
      Type: 'SecureString',
      Tier: 'Standard',
      Overwrite: true
    })
  );
  console.log(`  ${name}: gravado (${value.length} caracteres)`);
}
console.log('Pronto. Para a Lambda reler agora: npm run secrets:reload');
