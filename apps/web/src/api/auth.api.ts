import api from '../lib/axios';
import type { User } from '@vkbacademy/shared';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface NewStudentPayload {
  name: string;
  schoolYearId: string;
  password: string;
}

export interface RegisterStudentsPayload {
  guardianEmail: string;
  academySlug: string;
  /** Consentimiento explícito para el resumen semanal a la familia. */
  guardianDigestConsent: boolean;
  /** Versión de los textos legales que la familia ha aceptado (`LEGAL_VERSION`). */
  privacyConsentVersion: string;
  students: NewStudentPayload[];
}

export interface RegisteredStudent {
  name: string;
  username: string;
  schoolYear: string | null;
}

/** El servidor dormido tarda unos 30 s en arrancar; pasado el doble, no va a contestar. */
const TIMEOUT = { timeout: 60_000 };

export const authApi = {
  login: (payload: LoginPayload) =>
    api.post<AuthResponse>('/auth/login', payload, TIMEOUT).then((r) => r.data),

  registerStudents: (payload: RegisterStudentsPayload) =>
    api
      .post<{ students: RegisteredStudent[] }>('/auth/register-students', payload)
      .then((r) => r.data),

  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }).then((r) => r.data),

  getMe: () => api.get<User>('/users/me').then((r) => r.data),

  // Email o nombre de usuario: los alumnos autorregistrados no tienen email.
  forgotPassword: (identifier: string) =>
    api
      .post<{ message: string }>('/auth/forgot-password', { identifier }, TIMEOUT)
      .then((r) => r.data),

  resetPassword: (token: string, password: string) =>
    api
      .post<{ message: string }>('/auth/reset-password', { token, password }, TIMEOUT)
      .then((r) => r.data),
};
