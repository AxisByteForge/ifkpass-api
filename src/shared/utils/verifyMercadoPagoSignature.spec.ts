import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildSignatureManifest,
  verifyMercadoPagoSignature
} from './verifyMercadoPagoSignature';

const secret = 'test-secret';
const ts = '1704908010';
const requestId = 'bb56a2f1-6aae-46ac-982e-9dcd3581d08e';
const dataId = '123456789';

const sign = (manifest: string, key = secret) =>
  createHmac('sha256', key).update(manifest).digest('hex');

const header = (v1: string, t = ts) => `ts=${t},v1=${v1}`;

describe('buildSignatureManifest', () => {
  it('builds the full manifest in Mercado Pago order', () => {
    expect(buildSignatureManifest(ts, dataId, requestId)).toBe(
      `id:${dataId};request-id:${requestId};ts:${ts};`
    );
  });

  it('omits missing parts', () => {
    expect(buildSignatureManifest(ts)).toBe(`ts:${ts};`);
    expect(buildSignatureManifest(ts, undefined, requestId)).toBe(
      `request-id:${requestId};ts:${ts};`
    );
  });

  it('lowercases alphanumeric data.id', () => {
    expect(buildSignatureManifest(ts, 'ABC123')).toBe(`id:abc123;ts:${ts};`);
  });
});

describe('verifyMercadoPagoSignature', () => {
  const validV1 = sign(`id:${dataId};request-id:${requestId};ts:${ts};`);

  it('accepts a valid signature', () => {
    expect(
      verifyMercadoPagoSignature({
        xSignature: header(validV1),
        xRequestId: requestId,
        dataId,
        secret
      })
    ).toEqual({ valid: true });
  });

  it('accepts extra spaces in the header', () => {
    expect(
      verifyMercadoPagoSignature({
        xSignature: `ts=${ts}, v1=${validV1}`,
        xRequestId: requestId,
        dataId,
        secret
      }).valid
    ).toBe(true);
  });

  it('rejects a signature made with another secret', () => {
    const forged = sign(
      `id:${dataId};request-id:${requestId};ts:${ts};`,
      'other-secret'
    );
    expect(
      verifyMercadoPagoSignature({
        xSignature: header(forged),
        xRequestId: requestId,
        dataId,
        secret
      })
    ).toEqual({ valid: false, reason: 'mismatch' });
  });

  it('rejects when data.id was tampered with', () => {
    expect(
      verifyMercadoPagoSignature({
        xSignature: header(validV1),
        xRequestId: requestId,
        dataId: '999',
        secret
      })
    ).toEqual({ valid: false, reason: 'mismatch' });
  });

  it('rejects when ts was tampered with', () => {
    expect(
      verifyMercadoPagoSignature({
        xSignature: header(validV1, '1704908011'),
        xRequestId: requestId,
        dataId,
        secret
      })
    ).toEqual({ valid: false, reason: 'mismatch' });
  });

  it('rejects a missing header', () => {
    expect(
      verifyMercadoPagoSignature({ xRequestId: requestId, dataId, secret })
    ).toEqual({ valid: false, reason: 'missing_signature' });
  });

  it('rejects a malformed header', () => {
    for (const xSignature of ['garbage', `ts=${ts}`, `ts=${ts},v1=zz`]) {
      expect(
        verifyMercadoPagoSignature({ xSignature, dataId, secret })
      ).toEqual({ valid: false, reason: 'malformed' });
    }
  });

  it('fails closed when the secret is not configured', () => {
    expect(
      verifyMercadoPagoSignature({
        xSignature: header(validV1),
        xRequestId: requestId,
        dataId,
        secret: ''
      })
    ).toEqual({ valid: false, reason: 'missing_secret' });
  });
});
