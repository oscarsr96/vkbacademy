import { ValidationPipe } from '@nestjs/common';
import { RedeemItemDto } from './redeem-item.dto';

describe('RedeemItemDto', () => {
  // Las mismas opciones que main.ts: es lo que rechaza un `cost` colado
  const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
  const validate = (body: object) =>
    pipe.transform(body, { type: 'body', metatype: RedeemItemDto });

  it('acepta un artículo del catálogo', async () => {
    await expect(validate({ itemId: 'ball' })).resolves.toEqual({ itemId: 'ball' });
  });

  it('rechaza que el cliente mande el precio', async () => {
    await expect(validate({ itemId: 'ball', cost: 1 })).rejects.toThrow();
  });

  it('rechaza un artículo inventado', async () => {
    await expect(validate({ itemId: 'coche' })).rejects.toThrow();
  });
});
