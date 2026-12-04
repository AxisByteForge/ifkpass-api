export const CARD_VALIDITY_MONTHS = 12;

export type CardValidityReason =
  | 'valid'
  | 'expired'
  | 'unpaid'
  | 'not_approved'
  // Cancelada pelo admin da federação (status 'revoked')
  | 'revoked';

export interface CardValidity {
  isValid: boolean;
  reason: CardValidityReason;
  paidAt?: string;
  validUntil?: string;
}

interface CardValidityInput {
  status: string;
  paymentDetails?: {
    alreadyPaid: boolean;
    paidAt?: string;
    validUntil?: string;
    updatedAt: string;
  };
}

export const addMonths = (date: Date, months: number): Date => {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
};

export const computeValidUntil = (paidAt: Date): string =>
  addMonths(paidAt, CARD_VALIDITY_MONTHS).toISOString();

// Payments confirmed before paidAt/validUntil existed fall back to the last
// update of paymentDetails as the payment date.
export const getCardValidity = (
  user: CardValidityInput,
  now: Date = new Date()
): CardValidity => {
  const payment = user.paymentDetails;
  const paid = payment?.alreadyPaid === true;

  const paidAt = paid ? (payment.paidAt ?? payment.updatedAt) : undefined;
  const validUntil = paid
    ? (payment.validUntil ?? computeValidUntil(new Date(paidAt as string)))
    : undefined;

  if (user.status === 'revoked') {
    return { isValid: false, reason: 'revoked', paidAt, validUntil };
  }

  if (user.status !== 'approved') {
    return { isValid: false, reason: 'not_approved', paidAt, validUntil };
  }

  if (!paid) {
    return { isValid: false, reason: 'unpaid' };
  }

  if (new Date(validUntil as string).getTime() <= now.getTime()) {
    return { isValid: false, reason: 'expired', paidAt, validUntil };
  }

  return { isValid: true, reason: 'valid', paidAt, validUntil };
};
