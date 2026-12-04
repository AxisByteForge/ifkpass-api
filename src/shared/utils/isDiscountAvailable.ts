import { getPricing } from '@/shared/lib/config/pricing';

/**
 * Desconto vale até o fim do dia DISCOUNT_DEADLINE (MM-DD) do ano da data
 * informada. O ano é o da própria data (não o de quando a Lambda subiu),
 * para continuar certo depois da virada do ano com a Lambda já aquecida.
 */
export const isDiscountAvailable = (
  currentDate: Date,
  env: NodeJS.ProcessEnv = process.env
): boolean => {
  const { month, day } = getPricing(env).discountDeadline;
  const deadline = Date.UTC(
    currentDate.getUTCFullYear(),
    month - 1,
    day,
    23,
    59,
    59,
    999
  );
  return currentDate.getTime() <= deadline;
};
