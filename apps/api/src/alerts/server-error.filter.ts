import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Request } from 'express';
import { AlertsService } from './alerts.service';

/** Responde igual que Nest por defecto y, si el fallo es del servidor (5xx), avisa. */
@Catch()
export class ServerErrorFilter extends BaseExceptionFilter {
  constructor(private readonly alerts: AlertsService) {
    super();
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    if (statusOf(exception) >= 500) {
      const req = host.switchToHttp().getRequest<Request>();
      // El patrón de la ruta, no la URL: la URL puede llevar tokens
      const route = (req.route as { path?: string } | undefined)?.path ?? 'ruta desconocida';
      void this.alerts.notify(`${req.method} ${route}`, exception);
    }
    super.catch(exception, host);
  }
}

function statusOf(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  // Los errores de Express (JSON mal formado, cuerpo enorme) traen su propio código
  return (exception as { statusCode?: number } | null)?.statusCode ?? 500;
}
