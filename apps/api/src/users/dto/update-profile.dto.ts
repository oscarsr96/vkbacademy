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

  /** Obligatoria solo si se cambia la contraseña: una sesión abierta no basta. */
  @ValidateIf((dto: UpdateProfileDto) => dto.password !== undefined && dto.password !== null)
  @IsString({ message: 'Introduce tu contraseña actual' })
  @MinLength(1, { message: 'Introduce tu contraseña actual' })
  currentPassword?: string;
}
