import type { Either } from '@/shared/types/either';
import type { Failure } from '@/shared/types/failure.type';

export interface CreateProfileServiceRequest {
  id: string;
  body: {
    birthDate: string;
    city: string;
    cpf: string;
    dojo: string;
    rank: string;
    sensei: string;
    phone: string;
    photoUrl?: string;
  };
}

export interface CreateProfileOutput {
  message: string;
  /** Status do cadastro depois de salvar */
  status: string;
  /** true quando o salvamento mandou o cadastro para (nova) análise */
  sentToReview: boolean;
}

export type CreateProfileUseCaseResponse = Either<Failure, CreateProfileOutput>;
