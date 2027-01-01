import {
  Controller,
  Get,
  INestApplication,
  InternalServerErrorException,
  NotFoundException,
  Param,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { NotificationsService } from '../notifications/notifications.service';
import { AlertsService } from './alerts.service';
import { ServerErrorFilter } from './server-error.filter';

@Controller('prueba')
class PruebaController {
  @Get('rota/:token')
  rota(@Param('token') _token: string) {
    throw new Error('falla con el email madre@familia.es');
  }

  @Get('ia')
  ia() {
    throw new InternalServerErrorException('No se pudo <b>generar</b>');
  }

  @Get('no-existe')
  noExiste() {
    throw new NotFoundException('No encontrado');
  }
}

describe('Avisos de errores del servidor', () => {
  let app: INestApplication;
  let sendEmail: jest.Mock;

  async function arrancar(alertEmail: string | undefined) {
    sendEmail = jest.fn().mockResolvedValue(undefined);
    const env: Record<string, string | undefined> = {
      ALERT_EMAIL: alertEmail,
      FRONTEND_URL: 'https://academia.test',
    };
    const module = await Test.createTestingModule({
      controllers: [PruebaController],
      providers: [
        AlertsService,
        { provide: NotificationsService, useValue: { sendEmail } },
        { provide: ConfigService, useValue: { get: (k: string) => env[k] } },
        { provide: APP_FILTER, useClass: ServerErrorFilter },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  }

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('un error 500 avisa por correo y la respuesta al cliente no cambia', async () => {
    await arrancar('avisos@club.test');
    const res = await request(app.getHttpServer()).get('/prueba/ia').expect(500);

    expect(res.body.message).toBe('No se pudo <b>generar</b>');
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const [to, subject, html] = sendEmail.mock.calls[0] as [string, string, string];
    expect(to).toBe('avisos@club.test');
    expect(subject).toContain('academia.test');
    expect(html).toContain('GET /prueba/ia');
    expect(html).toContain('No se pudo &lt;b&gt;generar&lt;/b&gt;');
  });

  it('no mete en el correo datos de la petición ni el texto de un error inesperado', async () => {
    await arrancar('avisos@club.test');
    const res = await request(app.getHttpServer()).get('/prueba/rota/token-secreto').expect(500);

    expect(res.body).toEqual({ statusCode: 500, message: 'Internal server error' });
    const html = sendEmail.mock.calls[0][2] as string;
    expect(html).toContain('/prueba/rota/:token');
    expect(html).not.toContain('token-secreto');
    expect(html).not.toContain('madre@familia.es');
  });

  it('un 404 no avisa', async () => {
    await arrancar('avisos@club.test');
    await request(app.getHttpServer()).get('/prueba/no-existe').expect(404);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('una avalancha manda un correo por hora y cuenta los que se callaron', async () => {
    await arrancar('avisos@club.test');
    const ahora = jest.spyOn(Date, 'now').mockReturnValue(1_000_000_000_000);
    const alerts = app.get(AlertsService);

    for (let i = 0; i < 5; i++) await alerts.notify('IA', new Error('x'));
    expect(sendEmail).toHaveBeenCalledTimes(1);

    ahora.mockReturnValue(1_000_000_000_000 + 61 * 60_000);
    await alerts.notify('IA', new Error('x'));
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendEmail.mock.calls[1][2]).toContain('4 errores más');
  });

  it('sin ALERT_EMAIL no manda nada y la API responde igual', async () => {
    await arrancar(undefined);
    await request(app.getHttpServer()).get('/prueba/ia').expect(500);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
