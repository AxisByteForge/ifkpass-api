import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createProfile } from './create-profile.service';
import {
  findUserById,
  findUsersByCpf,
  updateUser
} from '@/infra/database/repository/user/user-db.service';
import {
  normalizeRank,
  beltCategoryFromRank,
  generateCardId
} from '@/shared/utils/karate-utils';
import { normalizePhone } from '@/shared/utils/normalizePhone';

vi.mock('@/shared/lib/db', () => ({
  db: {}
}));
vi.mock('@/infra/database/repository/user/user-db.service');
vi.mock('@/shared/utils/karate-utils');
vi.mock('@/shared/utils/normalizePhone');

const mockUser = {
  id: 'user-123',
  email: 'user@example.com',
  name: 'John',
  lastName: 'Doe',
  cpf: '12345678900',
  phone: '11999999999',
  status: 'approved',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

describe('CreateProfile Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(normalizeRank).mockReturnValue('Amarela');
    vi.mocked(beltCategoryFromRank).mockReturnValue('colored');
    vi.mocked(generateCardId).mockReturnValue('CARD-123456');
    vi.mocked(normalizePhone).mockImplementation((phone) =>
      phone.replace(/\D/g, '')
    );
    vi.mocked(findUsersByCpf).mockResolvedValue([]);
  });

  describe('CPF uniqueness', () => {
    const body = {
      birthDate: '1990-01-01',
      city: 'São Paulo/SP',
      cpf: '123.456.789-09',
      dojo: 'Dojo',
      rank: 'amarela',
      sensei: 'Sensei',
      phone: '11999999999'
    };

    it('blocks a CPF already used by another account (409)', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);
      vi.mocked(findUsersByCpf).mockResolvedValue([
        { ...mockUser, id: 'other-account', email: 'outro@example.com' }
      ]);

      const result = await createProfile({ id: 'user-123', body });

      expect(findUsersByCpf).toHaveBeenCalledWith('12345678909');
      expect(result.isLeft()).toBe(true);
      if (result.isLeft()) expect(result.value.statusCode).toBe(409);
      expect(updateUser).not.toHaveBeenCalled();
    });

    it('lets the owner save again with the same CPF and stores digits only', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);
      vi.mocked(findUsersByCpf).mockResolvedValue([mockUser]);
      vi.mocked(updateUser).mockResolvedValue();

      const result = await createProfile({ id: 'user-123', body });

      expect(result.isRight()).toBe(true);
      expect(updateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ cpf: '12345678909' })
      );
    });
  });

  describe('Profile Creation', () => {
    it('should successfully create user profile', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);
      vi.mocked(updateUser).mockResolvedValue();

      const result = await createProfile({
        id: 'user-123',
        body: {
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'amarela',
          sensei: 'Sensei Name',
          phone: '11999999999',
          photoUrl: 'http://example.com/photo.jpg'
        }
      });

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.message).toBe('Created');
      }

      expect(findUserById).toHaveBeenCalledWith('user-123');
      expect(normalizeRank).toHaveBeenCalledWith('amarela');
      expect(beltCategoryFromRank).toHaveBeenCalledWith('Amarela');
      expect(generateCardId).toHaveBeenCalled();
      expect(updateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'Amarela',
          sensei: 'Sensei Name',
          cardId: 'CARD-123456'
        })
      );
    });

    it('should return error when user not found', async () => {
      vi.mocked(findUserById).mockResolvedValue(null);

      const result = await createProfile({
        id: 'user-999',
        body: {
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'amarela',
          sensei: 'Sensei Name',
          phone: '11999999999',
          photoUrl: 'http://example.com/photo.jpg'
        }
      });

      expect(result.isLeft()).toBe(true);
      if (result.isLeft()) {
        expect(result.value.reason).toBe('User not found');
        expect(result.value.statusCode).toBe(404);
      }

      expect(findUserById).toHaveBeenCalledWith('user-999');
      expect(updateUser).not.toHaveBeenCalled();
    });
  });

  describe('Payment Details', () => {
    it('should create payment details for new profile', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);
      vi.mocked(updateUser).mockResolvedValue();

      await createProfile({
        id: 'user-123',
        body: {
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'amarela',
          sensei: 'Sensei Name',
          phone: '11999999999',
          photoUrl: 'http://example.com/photo.jpg'
        }
      });

      expect(updateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          paymentDetails: expect.objectContaining({
            alreadyPaid: false,
            status: 'pending',
            rank: 'Amarela',
            beltCategory: 'colored',
            cardId: 'CARD-123456',
            updatedAt: expect.any(String)
          })
        })
      );
    });

    it('should preserve existing payment details when updating profile', async () => {
      const mockUserPayment = {
        id: 'user-123',
        email: 'user@example.com',
        name: 'John',
        lastName: 'Doe',
        cpf: '12345678900',
        phone: '11999999999',
        status: 'approved',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        paymentDetails: {
          alreadyPaid: true,
          status: 'approved',
          paymentId: 'payment-123',
          updatedAt: new Date().toISOString()
        }
      };

      vi.mocked(findUserById).mockResolvedValue(mockUserPayment);
      vi.mocked(updateUser).mockResolvedValue();

      await createProfile({
        id: 'user-123',
        body: {
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'verde',
          sensei: 'Sensei Name',
          phone: '11999999999',
          photoUrl: 'http://example.com/photo.jpg'
        }
      });

      expect(updateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          paymentDetails: expect.objectContaining({
            alreadyPaid: true,
            status: 'approved',
            paymentId: 'payment-123',
            rank: 'Amarela',
            beltCategory: 'colored',
            cardId: 'CARD-123456'
          })
        })
      );
    });
  });

  describe('Card ID Generation', () => {
    it('should generate unique card ID for new profile', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);
      vi.mocked(updateUser).mockResolvedValue();

      await createProfile({
        id: 'user-123',
        body: {
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'amarela',
          sensei: 'Sensei Name',
          phone: '11999999999',
          photoUrl: 'http://example.com/photo.jpg'
        }
      });

      expect(generateCardId).toHaveBeenCalled();
      expect(updateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          cardId: 'CARD-123456'
        })
      );
    });
  });

  describe('Card ID Stability', () => {
    it('should keep the existing card ID when updating the profile', async () => {
      vi.mocked(findUserById).mockResolvedValue({
        ...mockUser,
        cardId: 'KTY-2026-existing'
      });
      vi.mocked(updateUser).mockResolvedValue();

      await createProfile({
        id: 'user-123',
        body: {
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'amarela',
          sensei: 'Sensei Name',
          phone: '11999999999'
        }
      });

      expect(generateCardId).not.toHaveBeenCalled();
      expect(updateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          cardId: 'KTY-2026-existing',
          paymentDetails: expect.objectContaining({
            cardId: 'KTY-2026-existing'
          })
        })
      );
    });
  });

  describe('Phone Normalization', () => {
    it('should normalize phone number removing non-digits', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);
      vi.mocked(updateUser).mockResolvedValue();

      await createProfile({
        id: 'user-123',
        body: {
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'amarela',
          sensei: 'Sensei Name',
          phone: '(11) 98765-4321',
          photoUrl: 'http://example.com/photo.jpg'
        }
      });

      expect(normalizePhone).toHaveBeenCalledWith('(11) 98765-4321');
      expect(updateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          phone: '11987654321'
        })
      );
    });

    it('should normalize phone with country code', async () => {
      vi.mocked(findUserById).mockResolvedValue(mockUser);
      vi.mocked(updateUser).mockResolvedValue();

      await createProfile({
        id: 'user-123',
        body: {
          birthDate: '1990-01-01',
          city: 'São Paulo',
          cpf: '12345678900',
          dojo: 'Dojo São Paulo',
          rank: 'amarela',
          sensei: 'Sensei Name',
          phone: '+55 11 98765-4321',
          photoUrl: 'http://example.com/photo.jpg'
        }
      });

      expect(normalizePhone).toHaveBeenCalledWith('+55 11 98765-4321');
      expect(updateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          phone: '5511987654321'
        })
      );
    });
  });

  describe('Review Status', () => {
    const printed = {
      birthDate: '1990-01-01',
      cpf: '12345678900',
      dojo: 'Dojo São Paulo',
      rank: 'Amarela',
      sensei: 'Sensei Name',
      photoUrl: 'https://bucket/users/user-123/profile-photo-1.jpg'
    };
    const body = { ...printed, city: 'São Paulo', phone: '11999999999' };
    const statusOf = () =>
      (vi.mocked(updateUser).mock.calls[0][1] as { status?: string }).status;

    beforeEach(() => {
      vi.mocked(updateUser).mockResolvedValue();
    });

    it('keeps an approved card when only phone/city change', async () => {
      vi.mocked(findUserById).mockResolvedValue({
        ...mockUser,
        ...printed,
        status: 'approved'
      });

      const result = await createProfile({
        id: 'user-123',
        body: { ...body, city: 'Campinas', phone: '11988887777' }
      });

      expect(statusOf()).toBeUndefined();
      if (result.isRight()) {
        expect(result.value).toMatchObject({
          status: 'approved',
          sentToReview: false
        });
      }
    });

    it.each([
      ['dojo', { dojo: 'Outro Dojo' }],
      ['cpf', { cpf: '98765432100' }],
      [
        'photo',
        { photoUrl: 'https://bucket/users/user-123/profile-photo-2.jpg' }
      ]
    ])('sends an approved user back to review when %s changes', async (_field, change) => {
      vi.mocked(findUserById).mockResolvedValue({
        ...mockUser,
        ...printed,
        status: 'approved'
      });

      const result = await createProfile({
        id: 'user-123',
        body: { ...body, ...change }
      });

      expect(statusOf()).toBe('pending');
      if (result.isRight()) {
        expect(result.value).toMatchObject({
          status: 'pending',
          sentToReview: true
        });
      }
    });

    it('resubmits a rejected user and keeps the previous reason for the admin', async () => {
      vi.mocked(findUserById).mockResolvedValue({
        ...mockUser,
        ...printed,
        status: 'rejected',
        rejectionCategory: 'photo'
      });

      await createProfile({ id: 'user-123', body });

      const update = vi.mocked(updateUser).mock.calls[0][1];
      expect(update.status).toBe('pending');
      expect(update.resubmittedAt).toEqual(expect.any(String));
      expect(update).not.toHaveProperty('rejectionCategory');
    });

    it('keeps a pending user pending without marking a resubmission', async () => {
      vi.mocked(findUserById).mockResolvedValue({
        ...mockUser,
        status: 'pending'
      });

      await createProfile({ id: 'user-123', body });

      const update = vi.mocked(updateUser).mock.calls[0][1];
      expect(update.status).toBeUndefined();
      expect(update).not.toHaveProperty('resubmittedAt');
    });
  });
});
