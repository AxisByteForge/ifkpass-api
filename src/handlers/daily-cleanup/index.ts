import { dailyCleanup } from '@/services/daily-cleanup/daily-cleanup.service';

/** Evento que o agendamento diário (EventBridge) envia para a Lambda. */
export const DAILY_CLEANUP_JOB = 'daily-cleanup';

export const isDailyCleanupEvent = (event: unknown): boolean =>
  typeof event === 'object' &&
  event !== null &&
  (event as { job?: unknown }).job === DAILY_CLEANUP_JOB;

/**
 * Não é rota HTTP: só o EventBridge chama. Requisições do API Gateway nunca
 * têm `job` no nível de cima do evento, então a limpeza não é disparável
 * pela internet. O log traz só contagens (nenhum dado pessoal).
 */
export const runDailyCleanup = async () => {
  const { value: summary } = await dailyCleanup();
  console.log('[daily-cleanup]', JSON.stringify(summary));
  return summary;
};
