import { describe, expect, it } from 'vitest';
import {
  buildCheckoutReturnUrl,
  buildPaymentReturnRedirect
} from './buildPaymentReturnRedirect';

describe('buildPaymentReturnRedirect', () => {
  it('points to the web app return page', () => {
    expect(buildPaymentReturnRedirect('http://localhost:5173', {})).toBe(
      'http://localhost:5173/pagamento/retorno'
    );
  });

  it('handles a trailing slash in WEB_APP_URL', () => {
    expect(
      buildPaymentReturnRedirect('https://kentouryukai.example.com/', null)
    ).toBe('https://kentouryukai.example.com/pagamento/retorno');
  });

  it('forwards Mercado Pago status params', () => {
    const url = new URL(
      buildPaymentReturnRedirect('https://kentouryukai.example.com', {
        status: 'approved',
        collection_status: 'approved',
        payment_id: '123',
        preference_id: 'pref-1'
      })
    );
    expect(url.searchParams.get('status')).toBe('approved');
    expect(url.searchParams.get('collection_status')).toBe('approved');
    expect(url.searchParams.get('payment_id')).toBe('123');
    expect(url.searchParams.get('preference_id')).toBe('pref-1');
  });

  it('drops unknown params and never lets the query choose the host', () => {
    const url = new URL(
      buildPaymentReturnRedirect('https://kentouryukai.example.com', {
        redirect: 'https://evil.example',
        next: '//evil.example',
        external_reference: 'user-id'
      })
    );
    expect(url.origin).toBe('https://kentouryukai.example.com');
    expect(url.search).toBe('');
  });
});

describe('buildCheckoutReturnUrl', () => {
  it('includes a named stage on the AWS domain', () => {
    expect(
      buildCheckoutReturnUrl(
        'abc.execute-api.us-east-1.amazonaws.com',
        'kentouryukaipass-api'
      )
    ).toBe(
      'https://abc.execute-api.us-east-1.amazonaws.com/kentouryukaipass-api/api/v1/mercado-pago/return'
    );
  });

  it('omits the stage on a custom domain (API mapped at the root)', () => {
    expect(
      buildCheckoutReturnUrl(
        'api.pass.kentouryukai.com.br',
        'kentouryukaipass-api'
      )
    ).toBe('https://api.pass.kentouryukai.com.br/api/v1/mercado-pago/return');
  });

  it('omits the $default stage', () => {
    expect(buildCheckoutReturnUrl('api.example.com', '$default')).toBe(
      'https://api.example.com/api/v1/mercado-pago/return'
    );
  });

  it('returns undefined without a domain (local invoke)', () => {
    expect(
      buildCheckoutReturnUrl(undefined, 'kentouryukaipass-api')
    ).toBeUndefined();
  });
});
