import { useAuthStore } from '../store/auth.store';
import { refreshSession } from './refresh-session';

// Memoriza la promesa: StrictMode monta dos veces en desarrollo.
let started: Promise<void> | null = null;

/**
 * Recupera la sesión al arrancar la app.
 *
 * El access token no se persiste a propósito, así que tras recargar la página
 * solo queda el refresh token. Sin este arranque, las guardas de ruta miran un
 * access token que todavía es null y mandan al alumno a /login teniendo una
 * sesión perfectamente válida: cada F5, cada enlace guardado y cada pestaña
 * nueva lo echaban fuera.
 *
 * El interceptor de 401 de axios no cubre este caso porque nunca llega a
 * dispararse: la redirección ocurre antes de que se haga ninguna petición.
 */
export function bootstrapSession(): Promise<void> {
  if (started) return started;

  const { accessToken, refreshToken } = useAuthStore.getState();

  // Nada que recuperar: ni sesión viva ni token con el que pedirla
  if (accessToken || !refreshToken) {
    useAuthStore.getState().setSessionReady(true);
    started = Promise.resolve();
    return started;
  }

  started = refreshSession()
    .then(() => undefined)
    // Si el token ya no vale, refreshSession cierra la sesión. Si la API no
    // responde, el token se conserva y basta con volver a cargar la página.
    .catch(() => undefined)
    .finally(() => {
      useAuthStore.getState().setSessionReady(true);
    });

  return started;
}
