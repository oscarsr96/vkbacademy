import { IsIn } from 'class-validator';
import { MERCH_CATALOG } from '@vkbacademy/shared';

export class RedeemItemDto {
  /** Solo el artículo: el nombre y el precio los pone el servidor. */
  @IsIn(
    MERCH_CATALOG.map((item) => item.id),
    { message: 'Ese artículo no está en la tienda' },
  )
  itemId: string;
}
