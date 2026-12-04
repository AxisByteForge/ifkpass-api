import {
  findUserById,
  findUsersByCpf,
  updateUser
} from '@/infra/database/repository/user/user-db.service';
import {
  normalizeRank,
  beltCategoryFromRank,
  generateCardId
} from '@/shared/utils/karate-utils';
import { normalizePhone } from '@/shared/utils/normalizePhone';
import {
  CreateProfileServiceRequest,
  CreateProfileUseCaseResponse
} from './create-profile.service.interface';
import { left, right } from '@/shared/types/either';
import { changedSensitiveFields } from '@/shared/utils/review';

export const createProfile = async (
  input: CreateProfileServiceRequest
): Promise<CreateProfileUseCaseResponse> => {
  const user = await findUserById(input.id);

  if (!user) {
    return left({
      reason: 'User not found',
      statusCode: 404
    });
  }

  // Um CPF = uma pessoa = uma carteirinha. Bloqueia o mesmo CPF em outra
  // conta (ex.: a pessoa se cadastrou de novo com outro e-mail).
  const cpf = input.body.cpf.replace(/\D/g, '');
  const sameCpf = await findUsersByCpf(cpf);
  if (sameCpf.some((other) => other.id !== user.id)) {
    return left({
      reason: 'CPF already registered to another account',
      statusCode: 409
    });
  }

  const normalizedRank = normalizeRank(input.body.rank);
  // Keep the existing cardId: it is printed on the card's QR code, so changing
  // it on every profile update would invalidate cards already issued.
  const cardId = user.cardId || generateCardId();
  const now = new Date().toISOString();

  // Prepare payment details update
  const currentPaymentDetails = user.paymentDetails || {
    alreadyPaid: false,
    status: 'pending',
    updatedAt: now
  };

  const updatedPaymentDetails = {
    ...currentPaymentDetails,
    rank: normalizedRank,
    beltCategory: beltCategoryFromRank(normalizedRank),
    cardId,
    updatedAt: now
  };

  // Status após salvar:
  // - recusado → volta para análise (reenvio após correção)
  // - aprovado → volta para análise só se mudou dado impresso na carteirinha
  // - pendente → continua pendente
  const changed = changedSensitiveFields(user, {
    ...input.body,
    rank: normalizedRank ?? input.body.rank
  });
  const resubmitted = user.status === 'rejected';
  const backToReview =
    resubmitted || (user.status === 'approved' && changed.length > 0);
  const status = backToReview ? 'pending' : user.status;

  await updateUser(input.id, {
    ...(backToReview && { status: 'pending' }),
    ...(resubmitted && { resubmittedAt: now }),
    birthDate: input.body.birthDate,
    city: input.body.city,
    cpf,
    dojo: input.body.dojo,
    rank: normalizedRank,
    sensei: input.body.sensei,
    photoUrl: input.body.photoUrl,
    phone: normalizePhone(input.body.phone),
    cardId,
    paymentDetails: updatedPaymentDetails
  });

  return right({
    message: 'Created',
    status,
    sentToReview: backToReview
  });
};
