import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockLogin = vi.fn();
const mockForgot = vi.fn();
const mockReset = vi.fn();
vi.mock('../api/auth.api', () => ({
  authApi: {
    login: (...args: unknown[]) => mockLogin(...args),
    forgotPassword: (...args: unknown[]) => mockForgot(...args),
    resetPassword: (...args: unknown[]) => mockReset(...args),
  },
}));

import LoginPage from './LoginPage';
import ForgotPasswordPage from './ForgotPasswordPage';
import ResetPasswordPage from './ResetPasswordPage';

function renderPage(page: ReactElement, url = '/') {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const SIN_SERVIDOR = /no hemos podido conectar con el servidor/i;
// Sin red, Axios rechaza sin `response`; el proxy de Render contesta en texto plano
const fallos: [string, unknown][] = [
  ['sin respuesta', new Error('Network Error')],
  ['respuesta que no es de la API', { response: { status: 429, data: 'Too Many Requests' } }],
];

describe.each(fallos)('pantallas de acceso con el servidor caído (%s)', (_caso, error) => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin.mockRejectedValue(error);
    mockForgot.mockRejectedValue(error);
    mockReset.mockRejectedValue(error);
  });

  it('el login lo avisa', async () => {
    renderPage(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email o nombre de usuario/i), 'alvaro');
    await userEvent.type(screen.getByLabelText(/contraseña/i), 'secreta123');
    await userEvent.click(screen.getByRole('button', { name: /entrar/i }));
    expect(await screen.findByText(SIN_SERVIDOR)).toBeInTheDocument();
  });

  it('recuperar contraseña lo avisa', async () => {
    renderPage(<ForgotPasswordPage />);
    await userEvent.type(screen.getByLabelText(/email o nombre de usuario/i), 'alvaro');
    await userEvent.click(screen.getByRole('button', { name: /enviar enlace/i }));
    expect(await screen.findByText(SIN_SERVIDOR)).toBeInTheDocument();
  });

  it('la contraseña nueva lo avisa', async () => {
    renderPage(<ResetPasswordPage />, '/reset-password?token=abc');
    const campos = document.querySelectorAll('input');
    await userEvent.type(campos[0], 'secreta123');
    await userEvent.type(campos[1], 'secreta123');
    await userEvent.click(document.querySelector('button[type="submit"]')!);
    expect(await screen.findByText(SIN_SERVIDOR)).toBeInTheDocument();
  });
});

describe('login con el servidor en marcha', () => {
  it('no avisa de nada antes de enviar y muestra el motivo que da la API', async () => {
    mockLogin.mockRejectedValue({
      response: { status: 401, data: { message: 'Credenciales inválidas' } },
    });
    renderPage(<LoginPage />);
    expect(screen.queryByText(SIN_SERVIDOR)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/email o nombre de usuario/i), 'alvaro');
    await userEvent.type(screen.getByLabelText(/contraseña/i), 'mal');
    await userEvent.click(screen.getByRole('button', { name: /entrar/i }));
    expect(await screen.findByText('Credenciales inválidas')).toBeInTheDocument();
    expect(screen.queryByText(SIN_SERVIDOR)).not.toBeInTheDocument();
  });
});
