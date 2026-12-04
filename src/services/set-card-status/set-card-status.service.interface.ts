import type { Either } from '@/shared/types/either';
import type { Failure } from '@/shared/types/failure.type';

export const REVOCATION_REASON_MIN = 10;
export const REVOCATION_REASON_MAX = 500;

export interface SetCardStatusRequest {
  userId: string;
  /** revoke: cancela uma carteirinha aprovada · reinstate: reativa */
  action: 'revoke' | 'reinstate';
  adminId: string;
  /** Obrigatório ao cancelar — o praticante vê esse texto */
  reason?: string;
}

export interface SetCardStatusOutput {
  message: string;
  status: 'approved' | 'revoked';
}

export type SetCardStatusResponse = Either<Failure, SetCardStatusOutput>;
