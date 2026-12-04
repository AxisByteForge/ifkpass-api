import {
  GetParametersByPathCommand,
  type Parameter,
  SSMClient
} from '@aws-sdk/client-ssm';

// Segredos de produção ficam no SSM Parameter Store (SecureString, grátis),
// em SECRETS_PATH (ex.: /kentouryukaipass/prod/DATABASE_URL). Na primeira
// requisição de cada instância da Lambda eles são lidos uma vez e copiados
// para process.env — o resto do código continua lendo process.env.
// Sem SECRETS_PATH (desenvolvimento local, testes) não faz nada: vale o .env.

type FetchPage = (nextToken?: string) => Promise<{
  parameters: Parameter[];
  nextToken?: string;
}>;

const ssmFetchPage =
  (path: string): FetchPage =>
  async (nextToken) => {
    const client = new SSMClient({ region: process.env.REGION || undefined });
    const out = await client.send(
      new GetParametersByPathCommand({
        Path: path,
        Recursive: false,
        WithDecryption: true,
        NextToken: nextToken
      })
    );
    return { parameters: out.Parameters ?? [], nextToken: out.NextToken };
  };

export const fetchSecrets = async (
  path: string,
  fetchPage: FetchPage = ssmFetchPage(path)
): Promise<Record<string, string>> => {
  const secrets: Record<string, string> = {};
  let nextToken: string | undefined;
  do {
    const page = await fetchPage(nextToken);
    for (const param of page.parameters) {
      const name = param.Name?.split('/').pop();
      if (name && param.Value !== undefined) secrets[name] = param.Value;
    }
    nextToken = page.nextToken;
  } while (nextToken);
  return secrets;
};

let loading: Promise<void> | undefined;

export const loadSecrets = (
  env: NodeJS.ProcessEnv = process.env,
  fetch: (path: string) => Promise<Record<string, string>> = fetchSecrets
): Promise<void> => {
  const path = env.SECRETS_PATH;
  if (!path) return Promise.resolve();

  loading ??= fetch(path.endsWith('/') ? path : `${path}/`)
    .then((secrets) => {
      Object.assign(env, secrets);
    })
    .catch((error) => {
      // Libera nova tentativa na próxima requisição em vez de travar a
      // instância sem segredos. Nunca logar os valores.
      loading = undefined;
      throw new Error(
        `Falha ao carregar segredos de ${path}: ${error instanceof Error ? error.name : 'erro'}`
      );
    });
  return loading;
};

export const resetSecretsCacheForTests = () => {
  loading = undefined;
};
