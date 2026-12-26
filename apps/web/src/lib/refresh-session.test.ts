import axios, { AxiosError, type AxiosAdapter, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatStream } from '../api/tutor.api';
import { useAuthStore } from '../store/auth.store';
import api from './axios';

/**
 * Servidor de mentira con la regla que importa: cada refresh token sirve UNA
 * vez. Se simula en el adaptador para ejercitar los interceptores de verdad.
 */
let validRefresh: string;
let validAccess: string;
let refreshCalls: number;
let refreshFailure: number | 'network' | null;
let coursesStatus: number;

const adapter: AxiosAdapter = async (config) => {
  await new Promise((r) => setTimeout(r, 5));
  const reply = (status: number, data: unknown = {}): AxiosResponse => {
    const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse;
    if (status >= 400) throw new AxiosError('fallo', undefined, config, null, response);
    return response;
  };

  if (config.url?.endsWith('/auth/refresh')) {
    refreshCalls++;
    if (refreshFailure === 'network') throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    if (refreshFailure) return reply(refreshFailure);
    if (JSON.parse(config.data).refreshToken !== validRefresh) return reply(401);
    validRefresh = `r${refreshCalls + 1}`;
    validAccess = `a${refreshCalls + 1}`;
    return reply(200, { accessToken: validAccess, refreshToken: validRefresh });
  }
  if (config.url === '/auth/login') return reply(401);
  if (config.headers.Authorization !== `Bearer ${validAccess}`) return reply(401);
  return reply(coursesStatus, 'cursos');
};

const session = () => useAuthStore.getState();
const user = { id: 'u1', name: 'Ana' } as never;

describe('renovación de la sesión', () => {
  const originalAdapter = axios.defaults.adapter;

  beforeEach(() => {
    axios.defaults.adapter = adapter;
    api.defaults.adapter = adapter;
    validRefresh = 'r1';
    validAccess = 'a1';
    refreshCalls = 0;
    refreshFailure = null;
    coursesStatus = 200;
    // Access token caducado, refresh token bueno
    useAuthStore.setState({ accessToken: 'caducado', refreshToken: 'r1', user });
  });

  afterEach(() => {
    axios.defaults.adapter = originalAdapter;
    vi.unstubAllGlobals();
  });

  it('varias peticiones a la vez comparten una sola renovación', async () => {
    const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);

    expect(results.map((r) => r.data)).toEqual(['cursos', 'cursos', 'cursos']);
    expect(refreshCalls).toBe(1);
    expect(session().refreshToken).toBe('r2');
  });

  it('usa el token que dejó otra pestaña, no el suyo ya gastado', async () => {
    validRefresh = 'de-otra-pestaña';
    const saved = JSON.parse(localStorage.getItem('vkb-auth')!);
    saved.state.refreshToken = 'de-otra-pestaña';
    localStorage.setItem('vkb-auth', JSON.stringify(saved));

    await expect(api.get('/a')).resolves.toMatchObject({ data: 'cursos' });
  });

  it.each(['network', 500, 429] as const)('un fallo pasajero (%s) no cierra la sesión', async (f) => {
    refreshFailure = f;
    await expect(api.get('/a')).rejects.toThrow();
    expect(session().refreshToken).toBe('r1');

    // Y en cuanto se recupera, sigue donde estaba
    refreshFailure = null;
    await expect(api.get('/a')).resolves.toMatchObject({ data: 'cursos' });
  });

  it('si el servidor rechaza el token, sí la cierra', async () => {
    refreshFailure = 401;
    await expect(api.get('/a')).rejects.toThrow();
    expect(session()).toMatchObject({ accessToken: null, refreshToken: null, user: null });
  });

  it('si falla la petición repetida, la sesión sigue abierta', async () => {
    coursesStatus = 500;
    await expect(api.get('/a')).rejects.toMatchObject({ response: { status: 500 } });
    expect(session().refreshToken).toBe('r2');
  });

  it('cerrar sesión durante la renovación no la vuelve a abrir', async () => {
    const pending = api.get('/a').catch(() => undefined);
    await vi.waitFor(() => expect(refreshCalls).toBe(1));
    session().logout();
    await pending;
    expect(session()).toMatchObject({ accessToken: null, refreshToken: null });
  });

  it('una contraseña incorrecta no intenta renovar', async () => {
    await expect(api.post('/auth/login', {})).rejects.toMatchObject({ response: { status: 401 } });
    expect(refreshCalls).toBe(0);
  });

  it('«Dudas» renueva y repite la pregunta', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const auth = (init.headers as Record<string, string>).Authorization;
      return new Response('', { status: auth === `Bearer ${validAccess}` ? 200 : 401 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await chatStream({ message: 'Hola' });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((fetchMock.mock.calls[1][1].body as FormData).get('message')).toBe('Hola');
  });
});
