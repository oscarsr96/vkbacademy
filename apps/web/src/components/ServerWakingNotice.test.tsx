import { act, render, screen } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const AVISO = /estamos arrancando la app/i;
const MINUTO = 60_000;

/** Carga módulos nuevos en cada prueba: la app recién abierta no sabe nada del servidor. */
async function abrirApp() {
  vi.resetModules();
  const { default: api } = await import('../lib/axios');
  const { trackServer } = await import('../lib/server-wake');
  const { default: Notice } = await import('./ServerWakingNotice');
  render(<Notice />);

  /** Petición que termina a los `ms`: con un código HTTP o, sin él, por fallo de red. */
  const pedir = (ms: number, status?: number) =>
    void api
      .get('/x', {
        adapter: async (config) => {
          await new Promise((r) => setTimeout(r, ms));
          if (!status) throw new AxiosError('Network Error', 'ERR_NETWORK', config);
          const res = { status, data: {}, statusText: '', headers: {}, config } as AxiosResponse;
          if (status >= 400) throw new AxiosError('fallo', undefined, config, null, res);
          return res;
        },
      })
      .catch(() => undefined);
  return { pedir, trackServer };
}

const pasan = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const visible = () => screen.queryByText(AVISO) !== null;

describe('aviso de arranque del servidor', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('sale si la API no contesta y se quita en cuanto responde', async () => {
    const { pedir } = await abrirApp();
    pedir(28_000, 200);
    await pasan(3_000);
    expect(visible()).toBe(false);
    await pasan(2_000);
    expect(visible()).toBe(true);
    await pasan(24_000);
    expect(visible()).toBe(false);
  });

  it('no sale si la API contesta a tiempo', async () => {
    const { pedir } = await abrirApp();
    pedir(800, 200);
    await pasan(10_000);
    expect(visible()).toBe(false);
  });

  it('no sale cuando lo lento es la IA y el servidor está despierto', async () => {
    const { pedir } = await abrirApp();
    pedir(100, 200);
    await pasan(MINUTO);
    pedir(46_000, 200);
    await pasan(20_000);
    expect(visible()).toBe(false);
  });

  it('vuelve a salir si la API se ha dormido con la página abierta', async () => {
    const { pedir } = await abrirApp();
    pedir(100, 200);
    await pasan(20 * MINUTO);
    pedir(28_000, 200);
    await pasan(5_000);
    expect(visible()).toBe(true);
  });

  it('un 502 del proxy no cuenta como despierta; un 401 de la API, sí', async () => {
    const { pedir } = await abrirApp();
    pedir(100, 502);
    await pasan(1_000);
    pedir(28_000, 401);
    await pasan(5_000);
    expect(visible()).toBe(true);
    await pasan(25_000);
    pedir(28_000, 200);
    await pasan(10_000);
    expect(visible()).toBe(false);
  });

  it('se quita si la petición falla por falta de red', async () => {
    const { pedir } = await abrirApp();
    pedir(10_000);
    await pasan(5_000);
    expect(visible()).toBe(true);
    await pasan(6_000);
    expect(visible()).toBe(false);
  });

  it('cubre también lo que no pasa por la instancia api (renovar sesión, Dudas)', async () => {
    const { trackServer } = await abrirApp();
    void trackServer(new Promise<{ status: number }>((r) => setTimeout(() => r({ status: 200 }), 28_000)));
    await pasan(5_000);
    expect(visible()).toBe(true);
    await pasan(24_000);
    expect(visible()).toBe(false);
  });
});
