import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { newPasswordData } from '../auth/new-password';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
        schoolYearId: true,
        schoolYear: { select: { id: true, name: true, label: true } },
        // Excluimos passwordHash
      },
    });

    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    // Con el email se recupera la contraseña: cambiarlo es tan sensible como ella
    const changesEmail = !!dto.email && dto.email !== user.email;
    if (dto.password || changesEmail) {
      const matches = await bcrypt.compare(dto.currentPassword ?? '', user.passwordHash);
      // 400 y no 401: el cliente trata el 401 como sesión caducada
      if (!matches) throw new BadRequestException('La contraseña actual no es correcta');
    }

    // Verificar que el nuevo email no esté en uso por otro usuario
    if (changesEmail) {
      const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
      if (existing) throw new BadRequestException('El email ya está en uso');
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.name) data.name = dto.name;
    if (dto.email) data.email = dto.email;
    if (dto.password) Object.assign(data, await newPasswordData(dto.password));

    return this.prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
        schoolYearId: true,
        schoolYear: { select: { id: true, name: true, label: true } },
      },
    });
  }
}
