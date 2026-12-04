import type { Either } from '@/shared/types/either';
import type { Failure } from '@/shared/types/failure.type';
import type { UserDbData } from '@/infra/database/repository/user/user-db.interface';
import type { CardValidity } from '@/shared/utils/getCardValidity';

export interface GetMeServiceRequest {
  userId: string;
}

export interface GetMeOutput extends UserDbData {
  validity: CardValidity;
}

export type GetMeUseCaseResponse = Either<Failure, GetMeOutput>;
