import type { Either } from '@/shared/types/either';
import type { Failure } from '@/shared/types/failure.type';
import type { CardValidityReason } from '@/shared/utils/getCardValidity';

export interface ValidateCardServiceRequest {
  cardId: string;
}

// Public endpoint: only data already printed on the card front, never CPF,
// e-mail, phone, birth date or payment details.
export interface ValidateCardOutput {
  cardId: string;
  isValid: boolean;
  reason: CardValidityReason;
  validUntil?: string;
  name: string;
  lastName: string;
  photoUrl?: string;
  rank?: string;
  dojo?: string;
  city?: string;
  sensei?: string;
  checkedAt: string;
}

export type ValidateCardUseCaseResponse = Either<Failure, ValidateCardOutput>;
