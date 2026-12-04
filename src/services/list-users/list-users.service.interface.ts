import type { Either } from '@/shared/types/either';
import type { Failure } from '@/shared/types/failure.type';
import type { UserDbData } from '@/infra/database/repository/user/user-db.interface';
import type { CardValidity } from '@/shared/utils/getCardValidity';

export const USER_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'revoked'
] as const;

export type UserStatusFilter = (typeof USER_STATUSES)[number];

export interface ListUsersRequest {
  status?: UserStatusFilter;
  search?: string;
  limit: number;
  offset: number;
}

export interface ListUsersOutput {
  users: Array<UserDbData & { validity: CardValidity }>;
  total: number;
  limit: number;
  offset: number;
}

export type ListUsersResponse = Either<Failure, ListUsersOutput>;
