import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchSecrets,
  loadSecrets,
  resetSecretsCacheForTests
} from './load-secrets';

describe('loadSecrets', () => {
  beforeEach(() => resetSecretsCacheForTests());

  it('não faz nada sem SECRETS_PATH (desenvolvimento local)', async () => {
    const env: NodeJS.ProcessEnv = { DATABASE_URL: 'local' };
    const fetch = vi.fn();
    await loadSecrets(env, fetch);
    expect(fetch).not.toHaveBeenCalled();
    expect(env.DATABASE_URL).toBe('local');
  });

  it('copia os segredos para o env, buscando uma vez só', async () => {
    const env: NodeJS.ProcessEnv = { SECRETS_PATH: '/kp/prod' };
    const fetch = vi.fn().mockResolvedValue({ DATABASE_URL: 'pg://x' });
    await loadSecrets(env, fetch);
    await loadSecrets(env, fetch);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/kp/prod/');
    expect(env.DATABASE_URL).toBe('pg://x');
  });

  it('se falhar, tenta de novo na próxima chamada e não expõe valores', async () => {
    const env: NodeJS.ProcessEnv = { SECRETS_PATH: '/kp/prod/' };
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error('x'), { name: 'AccessDenied' })
      )
      .mockResolvedValueOnce({ RESEND_API_KEY: 're_1' });
    await expect(loadSecrets(env, fetch)).rejects.toThrow(
      'Falha ao carregar segredos de /kp/prod/: AccessDenied'
    );
    await loadSecrets(env, fetch);
    expect(env.RESEND_API_KEY).toBe('re_1');
  });
});

describe('fetchSecrets', () => {
  it('pagina e usa só o último trecho do nome', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({
        parameters: [{ Name: '/kp/prod/A', Value: '1' }],
        nextToken: 't'
      })
      .mockResolvedValueOnce({
        parameters: [{ Name: '/kp/prod/B', Value: '2' }, { Name: '/kp/prod/C' }]
      });
    expect(await fetchSecrets('/kp/prod/', fetchPage)).toEqual({
      A: '1',
      B: '2'
    });
    expect(fetchPage).toHaveBeenLastCalledWith('t');
  });
});
