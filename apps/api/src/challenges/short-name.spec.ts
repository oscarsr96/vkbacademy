import { shortName } from './short-name';

describe('shortName', () => {
  it.each([
    ['Lucía García López', 'Lucía G.'],
    ['Lucía', 'Lucía'],
    ['  lucía   garcía ', 'lucía G.'],
    ['Juan Carlos Pérez', 'Juan C.'],
    ['José de la Cruz', 'José C.'],
    ['María del Mar Ruiz', 'María M.'],
    ['Iker Álvarez', 'Iker Á.'],
    ['García López, Lucía', 'Lucía G.'],
    ['Lucía,', 'Lucía'],
    ['Ana de', 'Ana'],
    ['', ''],
  ])('%p → %p', (full, short) => {
    expect(shortName(full)).toBe(short);
  });
});
