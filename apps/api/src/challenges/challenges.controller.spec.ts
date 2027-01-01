import { ForbiddenException } from '@nestjs/common';
import { SHOP_ENABLED } from '@vkbacademy/shared';
import { ChallengesController } from './challenges.controller';
import { ChallengesService } from './challenges.service';

describe('ChallengesController', () => {
  (SHOP_ENABLED ? it.skip : it)('con la tienda cerrada rechaza el canje sin tocar puntos', async () => {
    const service = { redeemItem: jest.fn() };
    const controller = new ChallengesController(service as unknown as ChallengesService);

    await expect(
      controller.redeemItem({ user: { id: 'u1' } }, { itemId: 'stickers' }, null),
    ).rejects.toThrow(ForbiddenException);
    expect(service.redeemItem).not.toHaveBeenCalled();
  });
});
