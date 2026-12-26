import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockPost = vi.fn();
vi.mock('../../lib/axios', () => ({
  default: { post: (...args: unknown[]) => mockPost(...args) },
}));

import ExercisePractice from './ExercisePractice';

function renderPractice() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ExercisePractice
        planId="p1"
        exercises={[
          { id: 'e1', statement: '¿Cuánto es 2+2?', type: 'SINGLE', options: ['tres', 'cuatro'] },
        ]}
      />
    </QueryClientProvider>,
  );
}

const comprobar = () => screen.getByRole('button', { name: /Comprobar/ });

describe('ExercisePractice — la solución llega con el intento', () => {
  beforeEach(() => mockPost.mockReset());

  it('enseña la solución que devuelve el servidor al comprobar', async () => {
    mockPost.mockResolvedValue({
      data: { verdict: 'incorrect', solution: 'cuatro', explanation: 'Dos más dos' },
    });
    renderPractice();
    expect(screen.queryByText('Solución:')).toBeNull();

    await userEvent.click(screen.getByText('tres'));
    await userEvent.click(comprobar());

    expect(mockPost).toHaveBeenCalledWith('/study-plans/p1/exercises/e1/attempt', {
      answer: 'tres',
    });
    expect(await screen.findByText('Solución:')).toBeInTheDocument();
    expect(screen.getByText('Dos más dos')).toBeInTheDocument();
    // La opción correcta queda marcada en verde
    expect(screen.getAllByText('cuatro')[0].closest('li')).toHaveStyle({ background: '#dcfce7' });
  });

  it('si el intento falla avisa, no revela nada y deja volver a comprobar', async () => {
    mockPost.mockRejectedValueOnce({ response: { data: { message: 'Demasiados intentos' } } });
    renderPractice();
    await userEvent.click(screen.getByText('tres'));
    await userEvent.click(comprobar());

    expect(await screen.findByText(/Demasiados intentos/)).toBeInTheDocument();
    expect(screen.queryByText('Solución:')).toBeNull();
    expect(comprobar()).toBeEnabled();

    mockPost.mockResolvedValue({
      data: { verdict: 'incorrect', solution: 'cuatro', explanation: '' },
    });
    await userEvent.click(comprobar());
    expect(await screen.findByText('Solución:')).toBeInTheDocument();
    expect(screen.queryByText(/Demasiados intentos/)).toBeNull();
  });
});
