import { createHmac, timingSafeEqual } from 'node:crypto';

export type SignatureCheck =
  | { valid: true }
  | {
      valid: false;
      reason: 'missing_secret' | 'missing_signature' | 'malformed' | 'mismatch';
    };

export interface SignatureInput {
  /** Header x-signature: "ts=<timestamp>,v1=<hmac hex>" */
  xSignature?: string;
  /** Header x-request-id */
  xRequestId?: string;
  /** data.id da notificação (query string `data.id`, ou body.data.id) */
  dataId?: string;
  secret?: string;
}

const parseSignatureHeader = (header: string) => {
  const parts: Record<string, string> = {};
  for (const part of header.split(',')) {
    const [key, ...rest] = part.split('=');
    if (key && rest.length) parts[key.trim()] = rest.join('=').trim();
  }
  return { ts: parts.ts, v1: parts.v1 };
};

// Manifesto do Mercado Pago: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
// — partes ausentes são omitidas; data.id alfanumérico vai em minúsculas.
export const buildSignatureManifest = (
  ts: string,
  dataId?: string,
  xRequestId?: string
): string => {
  let manifest = '';
  if (dataId) manifest += `id:${dataId.toLowerCase()};`;
  if (xRequestId) manifest += `request-id:${xRequestId};`;
  manifest += `ts:${ts};`;
  return manifest;
};

export const verifyMercadoPagoSignature = ({
  xSignature,
  xRequestId,
  dataId,
  secret
}: SignatureInput): SignatureCheck => {
  if (!secret) return { valid: false, reason: 'missing_secret' };
  if (!xSignature) return { valid: false, reason: 'missing_signature' };

  const { ts, v1 } = parseSignatureHeader(xSignature);
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) {
    return { valid: false, reason: 'malformed' };
  }

  const expected = createHmac('sha256', secret)
    .update(buildSignatureManifest(ts, dataId, xRequestId))
    .digest();
  const received = Buffer.from(v1, 'hex');

  return expected.length === received.length &&
    timingSafeEqual(expected, received)
    ? { valid: true }
    : { valid: false, reason: 'mismatch' };
};
