import {
  findUserById,
  updateUser
} from '@/infra/database/repository/user/user-db.service';
import type {
  ApproveUserServiceRequest,
  ApproveUserUseCaseResponse
} from './approve-user.service.interface';
import { left, right } from '@/shared/types/either';
import { isProfileComplete } from '@/shared/utils/review';

export const approveUser = async (
  input: ApproveUserServiceRequest
): Promise<ApproveUserUseCaseResponse> => {
  const user = await findUserById(input.userId);

  if (!user) {
    return left({
      reason: `User with ID ${input.userId} not found`,
      statusCode: 404
    });
  }

  // Só cadastros em análise são decididos: evita recusar quem já está
  // aprovado (e possivelmente pago) ou decidir duas vezes.
  if (user.status !== 'pending') {
    return left({
      reason: `User is not pending review (current status: ${user.status})`,
      statusCode: 409
    });
  }

  const reviewedAt = new Date().toISOString();

  if (input.status === 'approved') {
    if (!isProfileComplete(user)) {
      return left({
        reason:
          'Profile incomplete: cannot approve before the profile is filled',
        statusCode: 422
      });
    }

    await updateUser(input.userId, {
      status: 'approved',
      reviewedBy: input.adminId,
      reviewedAt,
      rejectionCategory: null,
      rejectionNote: null,
      resubmittedAt: null
    });

    return right({ message: 'User approved successfully' });
  }

  const note = input.rejectionNote?.trim() || null;

  if (!input.rejectionCategory) {
    return left({ reason: 'Rejection reason is required', statusCode: 400 });
  }

  if (input.rejectionCategory === 'other' && !note) {
    return left({
      reason: 'Rejection note is required when the reason is "other"',
      statusCode: 400
    });
  }

  await updateUser(input.userId, {
    status: 'rejected',
    reviewedBy: input.adminId,
    reviewedAt,
    rejectionCategory: input.rejectionCategory,
    rejectionNote: note,
    resubmittedAt: null
  });

  return right({ message: 'User rejected successfully' });
};
