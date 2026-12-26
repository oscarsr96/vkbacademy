import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';

/**
 * Datos para guardar una contraseña nueva, venga de donde venga (perfil, enlace
 * de recuperación o panel). En la misma escritura revoca las sesiones abiertas:
 * quien cambia la contraseña porque se la han robado espera que el otro salga.
 */
export async function newPasswordData(password: string) {
  return {
    passwordHash: await bcrypt.hash(password, 10),
    refreshTokens: { updateMany: { where: { revoked: false }, data: { revoked: true } } },
  } satisfies Prisma.UserUpdateInput;
}
