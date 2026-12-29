import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomBytes, randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { newPasswordData } from './new-password';
import { UsernameService } from '../username/username.service';
import { RegisterStudentsDto } from './dto/register-students.dto';
import { LoginDto } from './dto/login.dto';
import type { AuthTokens, JwtPayload } from '@vkbacademy/shared';

export type AuthResponse = AuthTokens & {
  user: {
    id: string;
    email: string | null;
    username: string | null;
    name: string;
    role: string;
    avatarUrl: string | null;
    schoolYearId: string | null;
    schoolYear: { id: string; name: string; label: string } | null;
    academyId: string | null;
    academy: {
      id: string;
      slug: string;
      name: string;
      logoUrl: string | null;
      primaryColor: string | null;
      isActive: boolean;
    } | null;
  };
};

/**
 * Dominios de las cuentas de ejemplo (superadmin@…, admin@…) que no son nuestros.
 * Esas cuentas existen en producción: mandar ahí el enlace de restablecer se lo
 * entregaría al dueño del dominio, y con él la cuenta.
 */
const FOREIGN_EMAIL_DOMAINS = ['vkbacademy.com', 'cboscar.com'];

function isForeignDomain(email: string): boolean {
  return FOREIGN_EMAIL_DOMAINS.includes(email.split('@').pop()!.trim().toLowerCase());
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly usernames: UsernameService,
  ) {}

  /**
   * Registro por familia: el padre o la madre da de alta a sus hijos y no
   * obtiene cuenta. Su email queda como dato de contacto en cada alumno.
   * Devuelve los usernames generados — es el único momento en que se muestran.
   */
  async registerStudents(dto: RegisterStudentsDto): Promise<{
    students: { name: string; username: string; schoolYear: string | null }[];
  }> {
    // 1. Resolver academia (obligatoria: sin ella el alumno no lo vería ningún admin)
    const academy = await this.prisma.academy.findUnique({
      where: { slug: dto.academySlug },
    });
    if (!academy) {
      throw new NotFoundException(`La academia "${dto.academySlug}" no existe`);
    }
    if (!academy.isActive) {
      throw new BadRequestException(`La academia "${dto.academySlug}" no está activa`);
    }
    const academyId = academy.id;

    // 2. Validar los cursos antes de tocar nada: un id inventado debe ser 400, no
    //    un fallo de clave foránea de Prisma sin envolver
    const requestedYearIds = [...new Set(dto.students.map((s) => s.schoolYearId))];
    const foundYears = await this.prisma.schoolYear.findMany({
      where: { id: { in: requestedYearIds } },
      select: { id: true },
    });
    const foundYearIds = new Set(foundYears.map((y) => y.id));
    const missingYearIds = requestedYearIds.filter((id) => !foundYearIds.has(id));
    if (missingYearIds.length > 0) {
      throw new BadRequestException(`Curso no válido: ${missingYearIds.join(', ')}`);
    }

    // 3. Usernames únicos, también entre hermanos del mismo formulario
    const usernames = await this.usernames.allocate(dto.students.map((s) => s.name));

    // 4. Hash independiente por alumno
    const passwordHashes = await Promise.all(dto.students.map((s) => bcrypt.hash(s.password, 10)));

    // Prueba de la aceptación: cuándo y qué texto. Va en cada alumno, así que se
    // borra con su cuenta.
    const privacyConsent = dto.privacyConsentVersion
      ? { privacyConsentAt: new Date(), privacyConsentVersion: dto.privacyConsentVersion }
      : {};

    // 5. Todos los hermanos o ninguno
    const created = await this.prisma
      .$transaction((tx) =>
        Promise.all(
          dto.students.map((studentDto, index) =>
            tx.user.create({
              data: {
                username: usernames[index],
                passwordHash: passwordHashes[index],
                name: studentDto.name,
                role: 'STUDENT',
                guardianEmail: dto.guardianEmail,
                ...privacyConsent,
                schoolYearId: studentDto.schoolYearId,
                academyMembers: { create: { academyId } },
              },
              include: { schoolYear: true },
            }),
          ),
        ),
      )
      .catch((error: unknown) => {
        // Carrera con otro registro simultáneo que se llevó el mismo username:
        // los usernames se reservan fuera de la transacción, así que puede colisionar
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new ConflictException(
            'No se ha podido completar el registro por un conflicto de nombres. Inténtalo de nuevo.',
          );
        }
        throw error;
      });

    // 6. Suscripción al resumen semanal, solo si la familia marcó la casilla.
    //    Fuera de la transacción y con su propio catch: que falle esto no puede
    //    dejar a los hijos sin cuenta.
    if (dto.guardianDigestConsent) {
      try {
        await this.prisma.guardianSubscription.upsert({
          where: { email: dto.guardianEmail },
          create: {
            email: dto.guardianEmail,
            consentAt: new Date(),
            token: randomBytes(32).toString('hex'),
          },
          // Volver a marcar la casilla reactiva una baja anterior. El token no se
          // toca: los enlaces ya enviados tienen que seguir dando de baja.
          update: { consentAt: new Date(), unsubscribedAt: null },
        });
      } catch (error) {
        this.logger.error(
          `No se pudo guardar la suscripción de ${dto.guardianEmail}`,
          error as Error,
        );
      }
    }

    return {
      students: created.map((u) => ({
        name: u.name,
        username: u.username!,
        schoolYear: u.schoolYear?.label ?? null,
      })),
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const isEmail = dto.identifier.includes('@');
    const user = isEmail
      ? await this.prisma.user.findUnique({
          where: { email: dto.identifier },
          include: { schoolYear: true, academyMembers: { take: 1, include: { academy: true } } },
        })
      : await this.prisma.user.findUnique({
          where: { username: dto.identifier.toLowerCase() },
          include: { schoolYear: true, academyMembers: { take: 1, include: { academy: true } } },
        });
    if (!user) throw new UnauthorizedException('Credenciales incorrectas');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Credenciales incorrectas');

    const membership = user.academyMembers[0];
    const academyId = membership?.academyId ?? null;
    const academy = membership?.academy ?? null;

    const tokens = await this.generateTokens({
      sub: user.id,
      email: user.email ?? '',
      role: user.role,
      academyId,
    });
    return { ...tokens, user: this.toPublic(user, academyId, academy) };
  }

  async refresh(token: string): Promise<AuthTokens> {
    const stored = await this.prisma.refreshToken.findUnique({ where: { token } });
    if (!stored || stored.revoked || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }

    // Invalidar el token usado (rotación)
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revoked: true },
    });

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: stored.userId },
      include: { academyMembers: { take: 1 } },
    });
    const academyId = user.academyMembers[0]?.academyId ?? null;
    return this.generateTokens({
      sub: user.id,
      email: user.email ?? '',
      role: user.role,
      academyId,
    });
  }

  async logout(token: string): Promise<{ message: string }> {
    await this.prisma.refreshToken.updateMany({
      where: { token },
      data: { revoked: true },
    });
    return { message: 'Sesión cerrada correctamente' };
  }

  /**
   * Solicita restablecimiento de contraseña.
   * Responde siempre con mensaje genérico para evitar enumeración de emails.
   */
  /**
   * Enlace de restablecimiento. Acepta email o nombre de usuario, como el
   * login. Los alumnos autorregistrados no tienen email: el enlace va al
   * email de contacto de su familia (`guardianEmail`), redactado para el
   * padre/madre. La respuesta es siempre la misma, exista o no la cuenta.
   */
  async forgotPassword(identifier: string): Promise<{ message: string }> {
    const response = { message: 'Si existe, recibirás un enlace en breve' };
    const value = identifier.trim();
    if (!value) return response;

    const user = value.includes('@')
      ? await this.prisma.user.findUnique({ where: { email: value } })
      : await this.prisma.user.findUnique({ where: { username: value.toLowerCase() } });
    if (!user) return response;

    // El secret incluye el passwordHash actual → el token queda invalidado al cambiar la contraseña
    const resetSecret = this.config.get<string>('JWT_SECRET')! + user.passwordHash;
    const token = this.jwtService.sign(
      { sub: user.id, purpose: 'reset' },
      { secret: resetSecret, expiresIn: '1h' },
    );

    const frontendUrl = this.config
      .get<string>('FRONTEND_URL', 'http://localhost:5173')
      .split(',')[0];
    const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

    if (user.email && !isForeignDomain(user.email)) {
      void this.notifications.sendPasswordReset({ email: user.email, name: user.name, resetUrl });
    } else if (user.guardianEmail && user.username) {
      void this.notifications.sendGuardianPasswordReset({
        guardianEmail: user.guardianEmail,
        studentName: user.name,
        username: user.username,
        resetUrl,
      });
    }
    // Sin email ni familia no hay a quién escribir: solo queda el admin.

    return response;
  }

  /** Valida el token y actualiza la contraseña */
  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    // Extraer payload sin verificar para leer el userId
    let payload: { sub: string; purpose: string } | null = null;
    try {
      payload = this.jwtService.decode(token) as { sub: string; purpose: string };
    } catch {
      throw new BadRequestException('Token inválido');
    }

    if (!payload?.sub || payload.purpose !== 'reset') {
      throw new BadRequestException('Token inválido');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new BadRequestException('Token inválido');

    // Verificar con el secret que incluye el passwordHash actual
    const resetSecret = this.config.get<string>('JWT_SECRET')! + user.passwordHash;
    try {
      this.jwtService.verify(token, { secret: resetSecret });
    } catch {
      throw new BadRequestException('Token inválido o expirado');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: await newPasswordData(newPassword),
    });

    return { message: 'Contraseña actualizada correctamente' };
  }

  private async generateTokens(payload: JwtPayload): Promise<AuthTokens> {
    const accessToken = this.jwtService.sign(payload);

    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET');
    const refreshExpiresIn = this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');

    const refreshToken = this.jwtService.sign(payload, {
      secret: refreshSecret,
      expiresIn: refreshExpiresIn,
      // La fecha del JWT va en segundos: sin un id propio, dos sesiones de la misma
      // cuenta en el mismo segundo darían el mismo token, que en BD es único.
      jwtid: randomUUID(),
    });

    // Calcular expiración del refresh token
    const days = parseInt(refreshExpiresIn.replace('d', ''), 10);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);

    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: payload.sub,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  private toPublic(
    user: {
      id: string;
      email: string | null;
      username?: string | null;
      name: string;
      role: string;
      avatarUrl: string | null;
      schoolYearId?: string | null;
      schoolYear?: { id: string; name: string; label: string } | null;
    },
    academyId?: string | null,
    academy?: {
      id: string;
      slug: string;
      name: string;
      logoUrl: string | null;
      primaryColor: string | null;
      isActive: boolean;
    } | null,
  ) {
    return {
      id: user.id,
      email: user.email,
      username: user.username ?? null,
      name: user.name,
      role: user.role,
      avatarUrl: user.avatarUrl,
      schoolYearId: user.schoolYearId ?? null,
      schoolYear: user.schoolYear ?? null,
      academyId: academyId ?? null,
      academy: academy ?? null,
    };
  }
}
