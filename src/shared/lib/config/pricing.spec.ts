import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PRICING, getPricing } from './pricing';

describe('getPricing', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses the current prices when nothing is configured', () => {
    expect(getPricing({})).toEqual(DEFAULT_PRICING);
    expect(DEFAULT_PRICING).toEqual({
      colored: 85,
      coloredDiscount: 55,
      black: 105,
      blackDiscount: 85,
      discountDeadline: { month: 3, day: 8 }
    });
  });

  it('reads every value from the environment, accepting cents', () => {
    expect(
      getPricing({
        PRICE_COLORED: '90',
        PRICE_COLORED_DISCOUNT: '60,50',
        PRICE_BLACK: ' 120.90 ',
        PRICE_BLACK_DISCOUNT: '99',
        DISCOUNT_DEADLINE: '04-15'
      })
    ).toEqual({
      colored: 90,
      coloredDiscount: 60.5,
      black: 120.9,
      blackDiscount: 99,
      discountDeadline: { month: 4, day: 15 }
    });
  });

  it('accepts any two-decimal value (no float rounding traps)', () => {
    for (const cents of ['85.29', '0.29', '99.99', '1.10', '70,07']) {
      const value = getPricing({ PRICE_COLORED: cents }).colored;
      expect(value).toBe(Number(cents.replace(',', '.')));
    }
  });

  it('falls back to the default (and warns) on invalid values', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const pricing = getPricing({
      PRICE_COLORED: 'abc',
      PRICE_COLORED_DISCOUNT: '-10',
      PRICE_BLACK: '0',
      PRICE_BLACK_DISCOUNT: '85.555',
      DISCOUNT_DEADLINE: '02-30'
    });

    expect(pricing).toEqual(DEFAULT_PRICING);
    expect(warn).toHaveBeenCalledTimes(5);
  });

  it('accepts Feb 29 and rejects malformed dates', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(getPricing({ DISCOUNT_DEADLINE: '02-29' }).discountDeadline).toEqual(
      { month: 2, day: 29 }
    );
    expect(
      getPricing({ DISCOUNT_DEADLINE: '2026-03-08' }).discountDeadline
    ).toEqual(DEFAULT_PRICING.discountDeadline);
  });
});
