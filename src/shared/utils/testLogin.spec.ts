import { describe, expect, it } from 'vitest';
import { isTestLogin } from './testLogin';

const env = {
  TEST_LOGIN_CODE: '123456',
  TEST_LOGIN_EMAILS: 'tester@example.com, outro@example.com',
  TEST_ADMIN_LOGIN_CODE: '654321',
  TEST_ADMIN_LOGIN_EMAILS: '*'
};

describe('isTestLogin', () => {
  it('accepts the user code for an allowed e-mail (case-insensitive)', () => {
    expect(isTestLogin('Tester@Example.com', '123456', 'user', env)).toBe(true);
    expect(isTestLogin('outro@example.com', '123456', 'user', env)).toBe(true);
  });

  it('rejects a wrong code and e-mails outside the list', () => {
    expect(isTestLogin('tester@example.com', '000000', 'user', env)).toBe(
      false
    );
    expect(isTestLogin('real.user@example.com', '123456', 'user', env)).toBe(
      false
    );
  });

  it('accepts any e-mail with the "*" wildcard, still requiring the code', () => {
    const open = { TEST_LOGIN_CODE: '123456', TEST_LOGIN_EMAILS: '*' };
    expect(isTestLogin('qualquer@example.com', '123456', 'user', open)).toBe(
      true
    );
    expect(isTestLogin('qualquer@example.com', '000000', 'user', open)).toBe(
      false
    );
  });

  it('keeps user and admin codes apart', () => {
    expect(isTestLogin('chefe@example.com', '654321', 'admin', env)).toBe(true);
    expect(isTestLogin('chefe@example.com', '123456', 'admin', env)).toBe(
      false
    );
    expect(isTestLogin('tester@example.com', '654321', 'user', env)).toBe(
      false
    );
  });

  it('is off when the variables are missing or invalid', () => {
    expect(isTestLogin('tester@example.com', '123456', 'user', {})).toBe(false);
    expect(isTestLogin('chefe@example.com', '654321', 'admin', {})).toBe(false);
    expect(
      isTestLogin('tester@example.com', '123456', 'user', {
        TEST_LOGIN_EMAILS: '*'
      })
    ).toBe(false);
    expect(
      isTestLogin('tester@example.com', 'abc', 'user', {
        TEST_LOGIN_CODE: 'abc',
        TEST_LOGIN_EMAILS: '*'
      })
    ).toBe(false);
  });
});
