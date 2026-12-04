// Ordem de graduação do Kyokushin (da iniciante à mais alta). A ordem
// importa: é a usada no seletor do perfil. Não há faixa Vermelha.
export const KARATE_RANKS = [
  'Branca',
  'Laranja',
  'Azul',
  'Amarela',
  'Verde',
  'Marrom',
  'Preta'
] as const;

export type KarateRank = (typeof KARATE_RANKS)[number];
export type BeltCategory = 'colored' | 'black';
