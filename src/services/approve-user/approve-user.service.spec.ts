import { describe, it, expect, vi, beforeEach } from 'vitest';
import { approveUser } from './approve-user.service';
import {
  findUserById,
  updateUser
} from '@/infra/database/repository/user/user-db.service';

vi.mock('@/shared/lib/db', () => ({
  db: {}
}));
vi.mock('@/infra/database/repository/user/user-db.service');

const completeProfile = {
  birthDate: '1995-04-12',
  cpf: '12345678909',
  dojo: 'Dojo Central',
  rank: 'Marrom',
  sensei: 'Sensei Exemplo',
  photoUrl: 'https://bucket/users/user-123/profile-photo-1.jpg'
};

const mockUser = {
  id: 'user-123',
  email: 'user@example.com',
  name: 'John',
  lastName: 'Doe',
  phone: '11999999999',
  status: 'pending',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...completeProfile
};

describe('ApproveUser Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(updateUser).mockResolvedValue();
  });

  describe('Approval', () => {
    it('approves a pending user with a complete profile and records the reviewer', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);

      const result = await approveUser({
        userId: 'user-123',
        status: 'approved',
        adminId: 'admin-1'
      });

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.message).toBe('User approved successfully');
      }
      expect(updateUser).toHaveBeenCalledWith('user-123', {
        status: 'approved',
        reviewedBy: 'admin-1',
        reviewedAt: expect.any(String),
        rejectionCategory: null,
        rejectionNote: null,
        resubmittedAt: null
      });
    });

    it('refuses to approve an incomplete profile (422)', async () => {
      vi.mocked(findUserById).mockResolvedValue({
        ...mockUser,
        photoUrl: undefined
      });

      const result = await approveUser({
        userId: 'user-123',
        status: 'approved',
        adminId: 'admin-1'
      });

      expect(result.isLeft()).toBe(true);
      if (result.isLeft()) expect(result.value.statusCode).toBe(422);
      expect(updateUser).not.toHaveBeenCalled();
    });
  });

  describe('Rejection', () => {
    it('rejects with a reason and keeps the optional note', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);

      const result = await approveUser({
        userId: 'user-123',
        status: 'rejected',
        adminId: 'admin-1',
        rejectionCategory: 'photo',
        rejectionNote: '  Foto escura, sem o rosto visível  '
      });

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.message).toBe('User rejected successfully');
      }
      expect(updateUser).toHaveBeenCalledWith('user-123', {
        status: 'rejected',
        reviewedBy: 'admin-1',
        reviewedAt: expect.any(String),
        rejectionCategory: 'photo',
        rejectionNote: 'Foto escura, sem o rosto visível',
        resubmittedAt: null
      });
    });

    it('allows rejecting an incomplete profile', async () => {
      vi.mocked(findUserById).mockResolvedValue({
        ...mockUser,
        cpf: undefined
      });

      const result = await approveUser({
        userId: 'user-123',
        status: 'rejected',
        adminId: 'admin-1',
        rejectionCategory: 'data_mismatch'
      });

      expect(result.isRight()).toBe(true);
    });

    it('requires a reason (400)', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);

      const result = await approveUser({
        userId: 'user-123',
        status: 'rejected',
        adminId: 'admin-1'
      });

      expect(result.isLeft()).toBe(true);
      if (result.isLeft()) expect(result.value.statusCode).toBe(400);
      expect(updateUser).not.toHaveBeenCalled();
    });

    it('requires a note when the reason is "other" (400)', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);

      const result = await approveUser({
        userId: 'user-123',
        status: 'rejected',
        adminId: 'admin-1',
        rejectionCategory: 'other',
        rejectionNote: '   '
      });

      expect(result.isLeft()).toBe(true);
      if (result.isLeft()) expect(result.value.statusCode).toBe(400);
      expect(updateUser).not.toHaveBeenCalled();
    });
  });

  describe('Guards', () => {
    it('returns 404 when the user does not exist', async () => {
      vi.mocked(findUserById).mockResolvedValue(null);

      const result = await approveUser({
        userId: 'missing',
        status: 'approved',
        adminId: 'admin-1'
      });

      expect(result.isLeft()).toBe(true);
      if (result.isLeft()) {
        expect(result.value.statusCode).toBe(404);
        expect(result.value.reason).toBe('User with ID missing not found');
      }
    });

    it.each([
      'approved',
      'rejected'
    ])('refuses to decide a user that is already %s (409)', async (status) => {
      vi.mocked(findUserById).mockResolvedValue({ ...mockUser, status });

      const result = await approveUser({
        userId: 'user-123',
        status: 'rejected',
        adminId: 'admin-1',
        rejectionCategory: 'photo'
      });

      expect(result.isLeft()).toBe(true);
      if (result.isLeft()) expect(result.value.statusCode).toBe(409);
      expect(updateUser).not.toHaveBeenCalled();
    });
  });
});
