import { HttpException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APIError } from '@anthropic-ai/sdk';
import { NotificationsService } from '../notifications/notifications.service';

/** Un correo por hora como mucho: una caída son cientos de errores iguales. */
const ALERT_INTERVAL_MS = 60 * 60_000;

/**
 * Avisa por correo a `ALERT_EMAIL` cuando la API falla. Sin esa variable no hace nada.
 *
 * El contador vive en memoria: tras un arranque en frío puede salir un correo de más.
 */
@Injectable()
export class AlertsService {
  private lastSentAt = 0;
  private silenced = 0;

  constructor(
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  async notify(where: string, error: unknown): Promise<void> {
    const to = this.config.get<string>('ALERT_EMAIL');
    if (!to) return;

    const now = Date.now();
    if (now - this.lastSentAt < ALERT_INTERVAL_MS) {
      this.silenced++;
      return;
    }
    const silenced = this.silenced;
    this.lastSentAt = now;
    this.silenced = 0;

    const site = this.config.get<string>('FRONTEND_URL') ?? 'entorno sin FRONTEND_URL';
    await this.notifications.sendEmail(
      to,
      `Error en VKB Academy (${site})`,
      `<p><strong>Dónde:</strong> ${escapeHtml(where)}</p>
       <p><strong>Qué:</strong> ${escapeHtml(describeError(error))}</p>
       ${silenced ? `<p>Desde el aviso anterior hubo ${silenced} errores más.</p>` : ''}
       <p>El detalle está en el log de Render. No llegará otro aviso hasta dentro de una hora.</p>`,
    );
  }
}

/**
 * Solo se cita el texto de los errores que escribimos nosotros o Anthropic (ahí
 * se lee «sin saldo»). El de uno inesperado puede traer datos de un alumno.
 */
function describeError(error: unknown): string {
  if (error instanceof HttpException || error instanceof APIError) {
    return `${error.name}: ${error.message}`.slice(0, 300);
  }
  return error instanceof Error ? error.name : 'Error desconocido';
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
