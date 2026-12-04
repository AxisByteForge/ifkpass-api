import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getMe } from './get-me.service';
import { findUserById } from '@/infra/database/repository/user/user-db.service';

vi.mock('@/shared/lib/db', () => ({
  db: {}
}));
vi.mock('@/infra/database/repository/user/user-db.service');

const mockUser = {
  id: 'user-123',
  email: 'user@example.com',
  name: 'John',
  lastName: 'Doe',
  status: 'approved',
  cardId: 'KTY-2026-abc',
  rank: 'Verde',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

describe('GetMe Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return 404 when the user does not exist', async () => {
    vi.mocked(findUserById).mockResolvedValue(null);

    const result = await getMe({ userId: 'user-999' });

    expect(result.isLeft()).toBe(true);
    if (result.isLeft()) {
      expect(result.value).toEqual({
        reason: 'User not found',
        statusCode: 404
      });
    }
  });

  it('should return the profile with a valid card when paid recently', async () => {
    const paidAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    vi.mocked(findUserById).mockResolvedValue({
      ...mockUser,
      paymentDetails: {
        alreadyPaid: true,
        status: 'approved',
        paidAt,
        updatedAt: paidAt
      }
    });

    const result = await getMe({ userId: 'user-123' });

    expect(findUserById).toHaveBeenCalledWith('user-123');
    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value.cardId).toBe('KTY-2026-abc');
      expect(result.value.validity.isValid).toBe(true);
      expect(result.value.validity.reason).toBe('valid');
      expect(result.value.validity.validUntil).toBeDefined();
    }
  });

  it('should flag an unpaid card', async () => {
    vi.mocked(findUserById).mockResolvedValue(mockUser);

    const result = await getMe({ userId: 'user-123' });

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value.validity).toEqual({
        isValid: false,
        reason: 'unpaid'
      });
    }
  });
});
