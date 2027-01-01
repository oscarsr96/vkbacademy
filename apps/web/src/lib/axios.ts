import axios from 'axios';
import { useAuthStore } from '../store/auth.store';
import { refreshSession } from './refresh-session';
import { requestFinished, requestStarted } from './server-wake';
import { useAcademyFilterStore } from '../store/academy-filter.store';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Interceptor: saber si la API está dormida (aviso «Estamos arrancando la app»).
// Va antes que el de 401, para que renovar la sesión no cuente como espera.
api.interceptors.request.use((config) => {
  requestStarted();
  return config;
});
api.interceptors.response.use(
  (response) => {
    requestFinished(response.status);
    return response;
  },
  (error) => {
    requestFinished(error.response?.status);
    return Promise.reject(error);
  },
);

// Interceptor: adjuntar token de acceso y X-Academy-Id (SUPER_ADMIN)
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // SUPER_ADMIN: enviar academia seleccionada como header
  const selectedAcademyId = useAcademyFilterStore.getState().selectedAcademyId;
  if (selectedAcademyId) {
    config.headers['X-Academy-Id'] = selectedAcademyId;
  }

  return config;
});

// Interceptor: manejar 401 y refrescar token
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    // En el login un 401 es «contraseña incorrecta», no una sesión caducada
    const expired =
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      originalRequest.url !== '/auth/login';

    if (expired) {
      originalRequest._retry = true;
      let accessToken: string;
      try {
        accessToken = await refreshSession();
      } catch {
        return Promise.reject(error);
      }
      // Fuera del try: si lo que falla es la petición repetida, la sesión es buena
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;
      return api(originalRequest);
    }

    return Promise.reject(error);
  },
);

export default api;
