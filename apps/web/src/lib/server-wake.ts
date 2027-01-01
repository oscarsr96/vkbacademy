import { create } from 'zustand';

/** Una API despierta contesta en menos de un segundo; dormida tarda unos 30. */
const SLOW_MS = 4_000;
/** Render la duerme tras 15 min sin visitas. Antes de eso, si tarda es por otra cosa. */
const AWAKE_MS = 14 * 60_000;

/** `true` mientras se espera a que la API arranque. */
export const useServerWaking = create<boolean>(() => false);

let pending = 0;
let lastReplyAt = -Infinity;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Llamar al enviar una petición a la API. */
export function requestStarted(): void {
  pending++;
  // Si ha contestado hace poco no está dormida: lo lento es la IA preparando un
  // curso, y ahí este aviso sería mentira.
  if (timer || Date.now() - lastReplyAt < AWAKE_MS) return;
  timer = setTimeout(() => useServerWaking.setState(true, true), SLOW_MS);
}

/** Llamar al terminar, con el código HTTP si lo hubo. */
export function requestFinished(status?: number): void {
  pending = Math.max(0, pending - 1);
  // 502-504 los da el proxy de Render cuando la API aún no está
  const replied = status !== undefined && !(status >= 502 && status <= 504);
  if (replied) lastReplyAt = Date.now();
  if (!replied && pending > 0) return;

  clearTimeout(timer);
  timer = undefined;
  useServerWaking.setState(false, true);
}

/** Para las llamadas que no pasan por la instancia `api`. */
export async function trackServer<T extends { status: number }>(request: Promise<T>): Promise<T> {
  requestStarted();
  try {
    const response = await request;
    requestFinished(response.status);
    return response;
  } catch (error) {
    requestFinished((error as { response?: { status?: number } } | null)?.response?.status);
    throw error;
  }
}
