import {
  findUserById,
  updateUser
} from '@/infra/database/repository/user/user-db.service';
import {
  PayCardServiceRequest,
  PayCardUseCaseResponse
} from './pay-card.service.interface';
import { createCheckoutPreference } from '@/infra/mercado-pago/mercado-pago.service';
import { left, right } from '@/shared/types/either';
import { getPricing } from '@/shared/lib/config/pricing';
import { isDiscountAvailable } from '@/shared/utils/isDiscountAvailable';
import { CURRENCY } from '@/shared/utils/consts';
import { computeValidUntil } from '@/shared/utils/getCardValidity';

// Valores vêm das variáveis de ambiente (ver src/shared/lib/config/pricing.ts)
const computeAmount = (rank: string | undefined, now: Date): number => {
  const discount = isDiscountAvailable(now);
  const prices = getPricing();

  if (rank === 'Preta') {
    return discount ? prices.blackDiscount : prices.black;
  }

  return discount ? prices.coloredDiscount : prices.colored;
};

const getBeltCategory = (rank?: string): string => {
  return rank === 'Preta' ? 'black' : 'colored';
};

export const payCard = async (
  input: PayCardServiceRequest
): Promise<PayCardUseCaseResponse> => {
  const user = await findUserById(input.userId);

  if (!user) {
    return left({
      reason: 'User not found',
      statusCode: 404
    });
  }

  if (user.status === 'pending') {
    return left({
      reason:
        'User application is still pending approval. Please wait for administrator review.',
      statusCode: 403
    });
  }

  if (user.status === 'rejected') {
    return left({
      reason: 'User application was rejected. Please contact administration.',
      statusCode: 403
    });
  }

  if (user.status === 'revoked') {
    return left({
      reason:
        'Card was cancelled by the federation. Please contact administration.',
      statusCode: 403
    });
  }

  const beltCategory = getBeltCategory(user.rank || undefined);
  const currentPaymentDetails = user.paymentDetails;

  if (input.action === 'complete-payment') {
    if (!input.paymentStatus) {
      return left({
        reason: 'Payment status is required',
        statusCode: 400
      });
    }

    if (
      currentPaymentDetails &&
      currentPaymentDetails.paymentId === input.paymentId &&
      currentPaymentDetails.status === input.paymentStatus
    ) {
      return right({
        message: 'Payment already processed.'
      });
    }

    const approved = input.paymentStatus === 'approved';
    const paidAt = approved ? new Date() : undefined;

    await updateUser(input.userId, {
      paymentDetails: {
        alreadyPaid: approved,
        status: input.paymentStatus,
        paymentId: input.paymentId,
        paidAt: paidAt?.toISOString() ?? currentPaymentDetails?.paidAt,
        validUntil: paidAt
          ? computeValidUntil(paidAt)
          : currentPaymentDetails?.validUntil,
        rank: user.rank,
        beltCategory,
        cardId: currentPaymentDetails?.cardId ?? user.cardId ?? '',
        amount: currentPaymentDetails?.amount ?? 0,
        currency: currentPaymentDetails?.currency ?? '',
        preferenceId: currentPaymentDetails?.preferenceId ?? '',
        discountApplied: currentPaymentDetails?.discountApplied ?? false,
        updatedAt: new Date().toISOString()
      }
    });

    return right({
      message:
        input.paymentStatus === 'approved'
          ? 'Payment confirmed successfully.'
          : 'Payment not approved. Check status on payment platform.'
    });
  }

  const now = new Date();
  const amount = computeAmount(user.rank || undefined, now);
  const discountApplied = isDiscountAvailable(now);

  const preference = await createCheckoutPreference({
    title: 'Kentouryukai Pass - Anuidade',
    description: 'Pagamento da anuidade da carteirinha Kentouryukai Pass',
    quantity: 1,
    currency: CURRENCY,
    unitPrice: amount,
    payer: {
      name: `${user.name} ${user.lastName}`.trim(),
      email: user.email
    },
    metadata: {
      userId: input.userId,
      rank: user.rank ?? 'Não informado',
      beltCategory,
      cardId: user.cardId ?? 'Não informado'
    },
    // Sem idempotencyKey fixa (era o cardId): o Mercado Pago devolveria a
    // primeira preferência criada, com valor e back_urls antigos. Preferência
    // duplicada é só um link a mais — não gera cobrança.
    backUrl: input.checkoutReturnUrl
  });

  await updateUser(input.userId, {
    paymentDetails: {
      alreadyPaid: currentPaymentDetails?.alreadyPaid ?? false,
      paidAt: currentPaymentDetails?.paidAt,
      validUntil: currentPaymentDetails?.validUntil,
      status: 'pending',
      preferenceId: preference.id,
      amount,
      currency: CURRENCY,
      discountApplied,
      rank: user.rank,
      beltCategory,
      cardId: user.cardId ?? '',
      updatedAt: new Date().toISOString()
    }
  });

  return right({
    checkoutUrl: preference.initPoint,
    sandBoxUrl: preference.sandboxInitPoint
  });
};
