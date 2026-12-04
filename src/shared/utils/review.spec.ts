import { describe, expect, it } from 'vitest';
import { changedSensitiveFields, isProfileComplete } from './review';

const profile = {
  birthDate: '1995-04-12',
  cpf: '12345678909',
  dojo: 'Dojo Central',
  rank: 'Marrom',
  sensei: 'Sensei Exemplo',
  photoUrl: 'https://bucket/users/u1/profile-photo-1.jpg'
};

describe('changedSensitiveFields', () => {
  it('returns nothing when the same data is resent', () => {
    expect(changedSensitiveFields(profile, profile)).toEqual([]);
  });

  it('ignores formatting differences', () => {
    expect(
      changedSensitiveFields(profile, {
        birthDate: '1995-04-12T00:00:00.000Z',
        cpf: '123.456.789-09',
        dojo: '  dojo   central ',
        rank: 'faixa marrom',
        sensei: 'SENSEI EXEMPLO'
      })
    ).toEqual([]);
  });

  it('detects each printed field that changed', () => {
    expect(
      changedSensitiveFields(profile, {
        ...profile,
        rank: 'Preta',
        photoUrl: 'https://bucket/users/u1/profile-photo-2.jpg'
      })
    ).toEqual(['rank', 'photoUrl']);
  });

  it('treats a missing incoming field (photo not resent) as unchanged', () => {
    const { photoUrl: _photo, ...withoutPhoto } = profile;
    expect(changedSensitiveFields(profile, withoutPhoto)).toEqual([]);
  });

  it('counts filling a previously empty field as a change', () => {
    expect(changedSensitiveFields({}, { dojo: 'Dojo Central' })).toEqual([
      'dojo'
    ]);
  });
});

describe('isProfileComplete', () => {
  it('requires every printed field, photo included', () => {
    expect(isProfileComplete(profile)).toBe(true);
    expect(isProfileComplete({ ...profile, photoUrl: undefined })).toBe(false);
    expect(isProfileComplete({ ...profile, cpf: '  ' })).toBe(false);
  });
});
