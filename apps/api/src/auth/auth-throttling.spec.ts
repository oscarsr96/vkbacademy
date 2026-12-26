import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import * as request from 'supertest';
import { buildThrottlerOptions } from '../config/throttler-options.factory';
import { TRUSTED_PROXIES } from '../config/trusted-proxies';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

/**
 * Límite de peticiones de /auth con la configuración real, por HTTP. Lo que se
 * vigila es el día del alta: decenas de familias entrando desde el wifi del club.
 */
describe('Límites de /auth', () => {
  let app: INestApplication;
  const CLOUDFLARE = '172.70.1.1';
  const RENDER = '10.0.0.5';

  beforeEach(async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot(buildThrottlerOptions(config))],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: { login: () => ({}), forgotPassword: () => ({}) } },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();
    const nest = module.createNestApplication<NestExpressApplication>();
    nest.set('trust proxy', TRUSTED_PROXIES);
    app = nest;
    // Un solo puerto para todo el test: si no, supertest abre un servidor por petición
    await app.listen(0);
  });

  afterEach(() => app.close());

  async function login(identifier: unknown, clientIp: string, spoofed = ''): Promise<number> {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', `${spoofed}${clientIp}, ${CLOUDFLARE}, ${RENDER}`)
      .send({ identifier, password: 'x' });
    return res.status;
  }

  it('40 alumnos distintos entran en el mismo minuto desde el wifi del club', async () => {
    for (let i = 0; i < 40; i++) expect(await login(`alumno-${i}`, '80.1.1.1')).toBe(200);
  });

  it('una misma cuenta admite 10 intentos por minuto, aunque cambie la IP', async () => {
    for (let i = 0; i < 10; i++) expect(await login('ana', `80.1.1.${i}`)).toBe(200);
    expect(await login('ana', '80.1.1.99')).toBe(429);
    expect(await login('ANA', '80.1.1.99')).toBe(429);
    expect(await login(['ana'], '80.1.1.99')).toBe(429);
    expect(await login('bruno', '80.1.1.99')).toBe(200);
  });

  it('una IP tiene tope aunque pruebe muchas cuentas, y no afecta a otra IP', async () => {
    for (let i = 0; i < 60; i++) await login(`a-${i}`, '80.1.1.1');
    expect(await login('otra', '80.1.1.1')).toBe(429);
    expect(await login('otra', '80.2.2.2')).toBe(200);
  });

  it('inventarse X-Forwarded-For no estrena cupo', async () => {
    for (let i = 0; i < 60; i++) await login(`a-${i}`, '80.1.1.1', `9.9.9.${i}, `);
    expect(await login('otra', '80.1.1.1', '9.9.9.200, ')).toBe(429);
  });

  it('forgot-password conserva 10 por minuto: cada petición manda un correo', async () => {
    const send = () =>
      request(app.getHttpServer())
        .post('/auth/forgot-password')
        .set('X-Forwarded-For', `80.1.1.1, ${CLOUDFLARE}, ${RENDER}`)
        .send({ identifier: 'ana' });
    for (let i = 0; i < 10; i++) expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(429);
  });
});
