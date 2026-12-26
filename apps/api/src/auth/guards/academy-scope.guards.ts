import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../types/authenticated-user';

// Aislamiento entre academias. El SUPER_ADMIN las gestiona todas y pasa siempre.
// Usar siempre DESPUÉS de JwtAuthGuard y RolesGuard.

interface ScopedRequest {
  user: AuthenticatedUser;
  params: { id?: string };
  body?: { userId?: unknown };
}

const requestOf = (context: ExecutionContext) =>
  context.switchToHttp().getRequest<ScopedRequest>();

/**
 * Un ADMIN sin academia no puede usar el panel: los services entienden
 * `academyId` nulo como «sin filtro», así que vería a los alumnos de todas.
 */
@Injectable()
export class RequireAcademyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = requestOf(context);
    if (user.role !== Role.SUPER_ADMIN && !user.academyId) {
      throw new ForbiddenException('Tu cuenta no está asignada a ninguna academia');
    }
    return true;
  }
}

/** La academia de la ruta (`:id`) tiene que ser la del ADMIN. */
@Injectable()
export class OwnAcademyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user, params } = requestOf(context);
    if (user.role !== Role.SUPER_ADMIN && (!user.academyId || user.academyId !== params.id)) {
      throw new ForbiddenException('No tienes acceso a esta academia');
    }
    return true;
  }
}

/**
 * El usuario sobre el que se actúa (`:id`, o `userId` del body) tiene que ser
 * miembro de la academia del ADMIN. Responde 404 y no 403 para no confirmar que
 * ese id existe en otra academia.
 */
@Injectable()
export class SameAcademyUserGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user, params, body } = requestOf(context);
    if (user.role === Role.SUPER_ADMIN) return true;

    // String(): el ValidationPipe corre después y convertiría ["id"] en "id"
    const targetId = params.id ?? String(body?.userId);
    const membership =
      user.academyId &&
      (await this.prisma.academyMember.findUnique({
        where: { userId_academyId: { userId: targetId, academyId: user.academyId } },
        select: { id: true },
      }));
    if (!membership) throw new NotFoundException('Usuario no encontrado');
    return true;
  }
}
