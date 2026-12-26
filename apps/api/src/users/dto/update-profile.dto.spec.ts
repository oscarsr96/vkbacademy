import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateProfileDto } from './update-profile.dto';

async function invalidFields(payload: object): Promise<string[]> {
  const errors = await validate(plainToInstance(UpdateProfileDto, payload));
  return errors.map((e) => e.property);
}

describe('UpdateProfileDto (#128)', () => {
  it('exige la contraseña actual cuando se cambia la contraseña', async () => {
    expect(await invalidFields({ password: 'nueva-clave' })).toEqual(['currentPassword']);
  });

  it('exige 8 caracteres, como el resto de la app', async () => {
    expect(await invalidFields({ password: '1234567', currentPassword: 'x' })).toEqual([
      'password',
    ]);
  });

  it('no la pide para cambiar solo el nombre', async () => {
    expect(await invalidFields({ name: 'Nuevo' })).toEqual([]);
  });
});
