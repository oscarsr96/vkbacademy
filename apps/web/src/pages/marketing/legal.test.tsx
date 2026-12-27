import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import PublicLayout from '../../layouts/PublicLayout';
import { LEGAL_ENTITY } from '../../legal/legal';
import CookiesPage from './CookiesPage';
import LegalNoticePage from './LegalNoticePage';
import PrivacyPage from './PrivacyPage';

const texto = (page: JSX.Element) =>
  render(<MemoryRouter>{page}</MemoryRouter>).container.textContent ?? '';

describe('textos legales', () => {
  beforeAll(() => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  });

  it('el aviso legal identifica al titular (LSSI, art. 10)', () => {
    const t = texto(<LegalNoticePage />);
    for (const dato of Object.values(LEGAL_ENTITY)) expect(t).toContain(dato);
  });

  it('la política de privacidad dice quién responde, a quién se envían los datos y cómo reclamar', () => {
    const t = texto(<PrivacyPage />);
    for (const dato of Object.values(LEGAL_ENTITY)) expect(t).toContain(dato);
    for (const proveedor of ['Render', 'Neon', 'Vercel', 'Resend', 'GitHub', 'Anthropic', 'Amazon'])
      expect(t).toContain(proveedor);
    expect(t).toContain('Agencia Española de Protección de Datos');
  });

  it('la página de cookies nombra lo único que se guarda en el navegador', () => {
    expect(texto(<CookiesPage />)).toContain('vkb-auth');
  });

  it('el pie de las páginas públicas enlaza los tres textos', () => {
    render(
      <MemoryRouter>
        <PublicLayout>contenido</PublicLayout>
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: /textos legales/i });
    const hrefs = within(nav)
      .getAllByRole('link')
      .map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['/privacidad', '/aviso-legal', '/cookies']);
  });
});
