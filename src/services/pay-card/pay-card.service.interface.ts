import type { Either } from '@/shared/types/either';
import type { Failure } from '@/shared/types/failure.type';

export interface PayCardServiceRequest {
  userId: string;
  action: 'create' | 'generate-checkout' | 'complete-payment';
  paymentStatus?: 'approved' | 'pending' | 'rejected';
  paymentId?: string;
  /** back_url do checkout (rota de retorno da própria API, https) */
  checkoutReturnUrl?: string;
}

export enum UserStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected'
}

export type BeltCategory = 'colored' | 'black';

export enum KarateRank {
  BRANCA = 'Branca',
  LARANJA = 'Laranja',
  AZUL = 'Azul',
  AMARELA = 'Amarela',
  VERDE = 'Verde',
  MARROM = 'Marrom',
  PRETA = 'Preta'
}

export interface PayCardOutput {
  checkoutUrl?: string;
  sandBoxUrl?: string;
  message?: string;
}

export type PayCardUseCaseResponse = Either<Failure, PayCardOutput>;
