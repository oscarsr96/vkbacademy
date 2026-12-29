import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Role, SHOP_ENABLED } from '@vkbacademy/shared';
import { buildNavLinks } from './layouts/AppLayout';
import AboutPage from './pages/marketing/AboutPage';
import LandingPage from './pages/marketing/LandingPage';
import PricingPage from './pages/marketing/PricingPage';

// Con la tienda cerrada, prometer premios es anunciar algo que no se puede pedir.
describe.skipIf(SHOP_ENABLED)('tienda cerrada', () => {
  beforeAll(() => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  it.each([Role.STUDENT, Role.ADMIN, Role.SUPER_ADMIN])('el menú de %s no la enlaza', (role) => {
    const rutas = buildNavLinks(role).map((l) => l.to);
    expect(rutas).not.toContain('/shop');
    expect(rutas).not.toContain('/admin/redemptions');
  });

  it.each([
    ['portada', LandingPage],
    ['nosotros', AboutPage],
    ['precios', PricingPage],
  ])('la página pública «%s» no promete premios', (_, Page) => {
    const { container } = render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    expect(container.textContent).not.toMatch(/canje|premio|merchandising|stickers|botella/i);
    const secciones = [...container.querySelectorAll('.lp-block')];
    expect(secciones.length).toBeGreaterThan(3);
  });
});
