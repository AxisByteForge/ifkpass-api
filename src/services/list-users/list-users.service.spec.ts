import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listUsers } from './list-users.service';
import { findUsers } from '@/infra/database/repository/user/user-db.service';

vi.mock('@/shared/lib/db', () => ({ db: {} }));
vi.mock('@/infra/database/repository/user/user-db.service');

const base = {
  name: 'Ana',
  lastName: 'Souza',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

describe('ListUsers Service', () => {
  beforeEach(() => vi.clearAllMocks());

  it('passes filters to the repository and echoes the pagination', async () => {
    vi.mocked(findUsers).mockResolvedValue({ data: [], total: 0 });

    const result = await listUsers({
      status: 'approved',
      search: 'ana',
      limit: 20,
      offset: 40
    });

    expect(findUsers).toHaveBeenCalledWith({
      status: 'approved',
      search: 'ana',
      limit: 20,
      offset: 40
    });
    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value).toMatchObject({ total: 0, limit: 20, offset: 40 });
    }
  });

  it('adds the card validity to each user', async () => {
    vi.mocked(findUsers).mockResolvedValue({
      total: 2,
      data: [
        {
          ...base,
          id: 'u1',
          email: 'a@x.com',
          status: 'approved',
          paymentDetails: {
            alreadyPaid: true,
            status: 'approved',
            paidAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }
        },
        { ...base, id: 'u2', email: 'b@x.com', status: 'revoked' }
      ]
    });

    const result = await listUsers({ limit: 20, offset: 0 });

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value.users.map((u) => u.validity.reason)).toEqual([
        'valid',
        'revoked'
      ]);
    }
  });
});
