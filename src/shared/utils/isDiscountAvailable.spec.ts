import { describe, it, expect } from 'vitest';
import { isDiscountAvailable } from './isDiscountAvailable';

describe('isDiscountAvailable', () => {
  it('should return true when current date is before the discount deadline', () => {
    const currentDate = new Date('2024-03-01T00:00:00.000Z');

    const result = isDiscountAvailable(currentDate);

    expect(result).toBe(true);
  });

  it('should return true when current date is exactly at the discount deadline', () => {
    const currentYear = new Date().getFullYear();
    const currentDate = new Date(`${currentYear}-03-08T23:59:59.999Z`);

    const result = isDiscountAvailable(currentDate);

    expect(result).toBe(true);
  });

  it('should return false when current date is after the discount deadline', () => {
    const currentYear = new Date().getFullYear();
    const currentDate = new Date(`${currentYear}-03-09T00:00:00.000Z`);

    const result = isDiscountAvailable(currentDate);

    expect(result).toBe(false);
  });

  it('uses DISCOUNT_DEADLINE from the environment', () => {
    const env = { DISCOUNT_DEADLINE: '04-15' };
    expect(isDiscountAvailable(new Date('2027-04-15T23:59:59.999Z'), env)).toBe(
      true
    );
    expect(isDiscountAvailable(new Date('2027-04-16T00:00:00.000Z'), env)).toBe(
      false
    );
  });

  it('uses the year of the date itself (warm Lambda across new year)', () => {
    expect(isDiscountAvailable(new Date('2031-03-08T12:00:00.000Z'), {})).toBe(
      true
    );
    expect(isDiscountAvailable(new Date('2031-03-09T00:00:00.000Z'), {})).toBe(
      false
    );
  });

  it('should return false when current date is significantly after the deadline', () => {
    const currentYear = new Date().getFullYear();
    const currentDate = new Date(`${currentYear}-12-31T23:59:59.999Z`);

    const result = isDiscountAvailable(currentDate);

    expect(result).toBe(false);
  });
});
