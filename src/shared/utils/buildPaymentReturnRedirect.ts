// Parâmetros que o Mercado Pago acrescenta às back_urls e que o site usa
// (ou pode vir a usar) na tela de retorno. Qualquer outro é descartado.
const FORWARDED_PARAMS = [
  'status',
  'collection_status',
  'payment_id',
  'collection_id',
  'preference_id',
  'merchant_order_id',
  'payment_type'
] as const;

export const PAYMENT_RETURN_PATH = '/pagamento/retorno';

/**
 * Destino do redirecionamento depois do checkout. O host é sempre o do site
 * (WEB_APP_URL) — nada da query decide para onde ir, então não há open redirect.
 */
export const buildPaymentReturnRedirect = (
  webAppUrl: string,
  query: Record<string, string | undefined> | null | undefined
): string => {
  const target = new URL(
    PAYMENT_RETURN_PATH,
    `${webAppUrl.replace(/\/$/, '')}/`
  );

  for (const name of FORWARDED_PARAMS) {
    const value = query?.[name];
    if (value) target.searchParams.set(name, value.slice(0, 100));
  }

  return target.toString();
};

/**
 * URL pública da rota de retorno desta API, derivada da própria requisição
 * (domínio + stage). É https mesmo em dev, o que o Mercado Pago exige para
 * aceitar back_urls com auto_return — URLs localhost são descartadas por ele.
 * O stage só entra no caminho no endereço da AWS (*.execute-api…): no
 * domínio próprio (api.pass.kentouryukai.com.br) a API fica na raiz.
 */
export const buildCheckoutReturnUrl = (
  domainName: string | undefined,
  stage: string | undefined
): string | undefined => {
  if (!domainName) return undefined;
  const awsDomain = domainName.includes('.execute-api.');
  const stagePrefix =
    awsDomain && stage && stage !== '$default' ? `/${stage}` : '';
  return `https://${domainName}${stagePrefix}/api/v1/mercado-pago/return`;
};
