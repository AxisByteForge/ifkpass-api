/**
 * Valores da anuidade e prazo do desconto, configuráveis por variável de
 * ambiente da Lambda (definidas no .env e repassadas pelo CDK):
 *
 *   PRICE_COLORED            faixa colorida, sem desconto   (padrão 85)
 *   PRICE_COLORED_DISCOUNT   faixa colorida, com desconto   (padrão 55)
 *   PRICE_BLACK              faixa preta, sem desconto      (padrão 105)
 *   PRICE_BLACK_DISCOUNT     faixa preta, com desconto      (padrão 85)
 *   DISCOUNT_DEADLINE        último dia do desconto, MM-DD  (padrão 03-08)
 *
 * Valores em reais; aceita centavos com ponto ou vírgula ("85.50", "85,50").
 * Variável ausente ou inválida usa o padrão (e avisa no log), para um erro
 * de digitação nunca derrubar o pagamento.
 */
export interface Pricing {
  colored: number;
  coloredDiscount: number;
  black: number;
  blackDiscount: number;
  /** Mês (1-12) e dia do último dia com desconto */
  discountDeadline: { month: number; day: number };
}

export const DEFAULT_PRICING: Pricing = {
  colored: 85,
  coloredDiscount: 55,
  black: 105,
  blackDiscount: 85,
  discountDeadline: { month: 3, day: 8 }
};

const parsePrice = (
  name: string,
  raw: string | undefined,
  fallback: number
): number => {
  if (raw === undefined || raw.trim() === '') return fallback;
  const text = raw.trim();
  // Checa o texto (não value * 100): conta com float erraria em ex. 85.29
  const value = Number(text.replace(',', '.'));
  if (!/^\d+([.,]\d{1,2})?$/.test(text) || value <= 0) {
    console.warn(`[pricing] ${name} inválido, usando o padrão ${fallback}`);
    return fallback;
  }
  return value;
};

const parseDeadline = (
  raw: string | undefined,
  fallback: Pricing['discountDeadline']
): Pricing['discountDeadline'] => {
  if (raw === undefined || raw.trim() === '') return fallback;
  const match = /^(\d{1,2})-(\d{1,2})$/.exec(raw.trim());
  const month = Number(match?.[1]);
  const day = Number(match?.[2]);
  // Valida contra um ano bissexto para aceitar 02-29 só se existir no calendário
  const probe = new Date(Date.UTC(2024, month - 1, day));
  if (
    !match ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    console.warn(
      '[pricing] DISCOUNT_DEADLINE inválido (use MM-DD), usando 03-08'
    );
    return fallback;
  }
  return { month, day };
};

export const getPricing = (env: NodeJS.ProcessEnv = process.env): Pricing => ({
  colored: parsePrice(
    'PRICE_COLORED',
    env.PRICE_COLORED,
    DEFAULT_PRICING.colored
  ),
  coloredDiscount: parsePrice(
    'PRICE_COLORED_DISCOUNT',
    env.PRICE_COLORED_DISCOUNT,
    DEFAULT_PRICING.coloredDiscount
  ),
  black: parsePrice('PRICE_BLACK', env.PRICE_BLACK, DEFAULT_PRICING.black),
  blackDiscount: parsePrice(
    'PRICE_BLACK_DISCOUNT',
    env.PRICE_BLACK_DISCOUNT,
    DEFAULT_PRICING.blackDiscount
  ),
  discountDeadline: parseDeadline(
    env.DISCOUNT_DEADLINE,
    DEFAULT_PRICING.discountDeadline
  )
});
