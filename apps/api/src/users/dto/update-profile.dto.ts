import { IsEmail, IsOptional, IsString, MinLength, ValidateIf } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password?: string;

  /**
   * Obligatoria para cambiar la contraseña o el email: una sesión abierta no
   * basta. Lo del email lo comprueba el service, que sabe si de verdad cambia.
   */
  @ValidateIf((dto: UpdateProfileDto) => dto.password != null || dto.currentPassword != null)
  @IsString({ message: 'Introduce tu contraseña actual' })
  @MinLength(1, { message: 'Introduce tu contraseña actual' })
  currentPassword?: string;
}
