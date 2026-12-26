import { ExecutionContext, SetMetadata } from '@nestjs/common';
import { ThrottlerOptions } from '@nestjs/throttler';

const ACCOUNT_THROTTLE_KEY = 'accountThrottle';

/**
 * Marca una ruta anónima para que, además del cupo por IP, cuente los intentos
 * por cuenta (el `identifier` del body).
 *
 * El cupo por IP tiene que ser holgado, porque un equipo entero entra desde el
 * mismo wifi; quien frena el adivinar contraseñas es este.
 */
export const AccountThrottle = () => SetMetadata(ACCOUNT_THROTTLE_KEY, true);

export const accountThrottler: ThrottlerOptions = {
  name: 'account',
  ttl: 60000,
  limit: 10,
  skipIf: (context: ExecutionContext) =>
    Reflect.getMetadata(ACCOUNT_THROTTLE_KEY, context.getHandler()) !== true,
  // El guard corre antes del ValidationPipe: se convierte a string igual que
  // hará él, para que ["ana"] y "ANA" cuenten contra la misma cuenta.
  getTracker: (req: Record<string, unknown>) => {
    const body = req.body as { identifier?: unknown } | undefined;
    return `account:${String(body?.identifier ?? '').toLowerCase()}`;
  },
};
