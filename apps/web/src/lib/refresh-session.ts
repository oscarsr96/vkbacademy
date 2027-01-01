import axios from 'axios';
import { useAuthStore } from '../store/auth.store';
import { trackServer } from './server-wake';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

let inFlight: Promise<string> | null = null;

/**
 * Renueva la sesión y devuelve el access token nuevo.
 *
 * /auth/refresh ROTA el token: el usado queda revocado, y mandarlo dos veces
 * cierra la sesión. Por eso todo el que necesite renovar pasa por aquí: las
 * llamadas simultáneas comparten una sola renovación.
 *
 * Solo cierra la sesión si el servidor dice que ya no vale (401). Con la API
 * dormida o sin red se rechaza, pero el alumno conserva su sesión.
 */
export function refreshSession(): Promise<string> {
  inFlight ??= withTabLock(rotate).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function rotate(): Promise<string> {
  // El token guardado es común a todas las pestañas y el de memoria no se entera
  // si otra lo ha rotado: se relee justo antes de usarlo.
  const userId = useAuthStore.getState().user?.id;
  // `persist` no existe si el navegador bloquea localStorage.
  await useAuthStore.persist?.rehydrate();
  const { refreshToken, user, logout } = useAuthStore.getState();

  if (!refreshToken) {
    logout();
    throw new Error('No hay sesión que renovar');
  }
  // En otra pestaña ha entrado otra persona (hermanos con el mismo ordenador):
  // se recarga para no mezclar los datos de los dos en esta.
  if (userId && user?.id !== userId) {
    window.location.reload();
    throw new Error('La sesión ha cambiado de usuario');
  }

  try {
    const { data } = await trackServer(
      axios.post(
        `${BASE_URL}/auth/refresh`,
        { refreshToken },
        // Holgado: la API puede tardar casi un minuto en despertar
        { timeout: 90_000 },
      ),
    );
    // Si ha cerrado sesión mientras tanto, no se la volvemos a abrir
    if (useAuthStore.getState().refreshToken !== refreshToken) {
      throw new Error('La sesión se cerró durante la renovación');
    }
    useAuthStore.getState().setTokens(data);
    return data.accessToken;
  } catch (error) {
    const rejected = axios.isAxiosError(error) && error.response?.status === 401;
    if (rejected && useAuthStore.getState().refreshToken === refreshToken) logout();
    throw error;
  }
}

/** Una pestaña cada vez. Sin Web Locks (navegadores antiguos) va sin turno. */
async function withTabLock(task: () => Promise<string>): Promise<string> {
  if (!navigator.locks) return task();
  return navigator.locks.request('vkb-refresh', task);
}
