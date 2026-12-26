import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../types/authenticated-user';

/**
 * Frontera entre ADMIN y SUPER_ADMIN en la gestión de usuarios.
 *
 *  - Solo un SUPER_ADMIN puede otorgar el rol SUPER_ADMIN.
 *  - Solo un SUPER_ADMIN puede modificar la cuenta de otro: restablecerle la
 *    contraseña o cambiarle el email equivale a entrar como él.
 *  - Nadie se cambia el rol a sí mismo, para que siempre conste quién promovió.
 *
 * Usar siempre DESPUÉS de JwtAuthGuard y RolesGuard.
 */
@Injectable()
export class SuperAdminBoundaryGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user, params, body } = context.switchToHttp().getRequest<{
      user: AuthenticatedUser;
      params: { id?: string };
      body?: { role?: unknown };
    }>();
    const targetId = params.id;
    const changesRole = body?.role !== undefined;

    if (changesRole && targetId === user.id) {
      throw new ForbiddenException('No puedes cambiar tu propio rol');
    }

    if (user.role === Role.SUPER_ADMIN) return true;

    // Los guards corren antes que el ValidationPipe, que convierte a string:
    // ["SUPER_ADMIN"] acabaría siendo "SUPER_ADMIN". Se compara ya convertido.
    if (changesRole && String(body?.role) === Role.SUPER_ADMIN) {
      throw new ForbiddenException('Solo un super admin puede otorgar ese rol');
    }

    if (targetId) {
      const target = await this.prisma.user.findUnique({
        where: { id: targetId },
        select: { role: true },
      });
      if (target?.role === Role.SUPER_ADMIN) {
        throw new ForbiddenException('Solo un super admin puede gestionar esta cuenta');
      }
    }

    return true;
  }
}
