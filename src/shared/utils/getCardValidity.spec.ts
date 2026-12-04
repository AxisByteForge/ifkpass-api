import { describe, it, expect } from 'vitest';
import {
  addMonths,
  computeValidUntil,
  getCardValidity
} from './getCardValidity';

const now = new Date('2026-12-03T12:00:00.000Z');

describe('getCardValidity', () => {
  it('should be valid when approved, paid and inside the 12-month window', () => {
    const result = getCardValidity(
      {
        status: 'approved',
        paymentDetails: {
          alreadyPaid: true,
          paidAt: '2026-03-01T10:00:00.000Z',
          validUntil: '2027-03-01T10:00:00.000Z',
          updatedAt: '2026-03-01T10:00:00.000Z'
        }
      },
      now
    );

    expect(result).toEqual({
      isValid: true,
      reason: 'valid',
      paidAt: '2026-03-01T10:00:00.000Z',
      validUntil: '2027-03-01T10:00:00.000Z'
    });
  });

  it('should be expired after validUntil', () => {
    const result = getCardValidity(
      {
        status: 'approved',
        paymentDetails: {
          alreadyPaid: true,
          paidAt: '2025-11-01T10:00:00.000Z',
          validUntil: '2026-11-01T10:00:00.000Z',
          updatedAt: '2025-11-01T10:00:00.000Z'
        }
      },
      now
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toBe('expired');
  });

  it('should be unpaid when alreadyPaid is false', () => {
    const result = getCardValidity(
      {
        status: 'approved',
        paymentDetails: { alreadyPaid: false, updatedAt: now.toISOString() }
      },
      now
    );

    expect(result).toEqual({ isValid: false, reason: 'unpaid' });
  });

  it('should be unpaid when there are no payment details', () => {
    const result = getCardValidity({ status: 'approved' }, now);

    expect(result).toEqual({ isValid: false, reason: 'unpaid' });
  });

  it('should be not_approved for pending or rejected users even if paid', () => {
    for (const status of ['pending', 'rejected']) {
      const result = getCardValidity(
        {
          status,
          paymentDetails: {
            alreadyPaid: true,
            paidAt: '2026-06-01T00:00:00.000Z',
            updatedAt: '2026-06-01T00:00:00.000Z'
          }
        },
        now
      );

      expect(result.isValid).toBe(false);
      expect(result.reason).toBe('not_approved');
    }
  });

  it('should be revoked when the federation cancelled the card, even if paid and in date', () => {
    const result = getCardValidity(
      {
        status: 'revoked',
        paymentDetails: {
          alreadyPaid: true,
          paidAt: '2026-06-01T00:00:00.000Z',
          updatedAt: '2026-06-01T00:00:00.000Z'
        }
      },
      now
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toBe('revoked');
  });

  it('should fall back to paymentDetails.updatedAt for legacy payments', () => {
    const result = getCardValidity(
      {
        status: 'approved',
        paymentDetails: {
          alreadyPaid: true,
          updatedAt: '2026-05-10T08:00:00.000Z'
        }
      },
      now
    );

    expect(result).toEqual({
      isValid: true,
      reason: 'valid',
      paidAt: '2026-05-10T08:00:00.000Z',
      validUntil: '2027-05-10T08:00:00.000Z'
    });
  });
});

describe('addMonths / computeValidUntil', () => {
  it('should add 12 months in UTC', () => {
    expect(computeValidUntil(new Date('2026-12-03T23:30:00.000Z'))).toBe(
      '2027-12-03T23:30:00.000Z'
    );
  });

  it('should not mutate the input date', () => {
    const date = new Date('2026-01-15T00:00:00.000Z');
    addMonths(date, 12);
    expect(date.toISOString()).toBe('2026-01-15T00:00:00.000Z');
  });
});
