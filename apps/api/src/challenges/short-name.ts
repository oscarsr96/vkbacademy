const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'i', 'da', 'do', 'dos']);

/**
 * «Lucía García López» → «Lucía G.». Es como ve un alumno a sus compañeros: son
 * menores, y el apellido no debe salir del servidor.
 *
 * El nombre es un solo campo de texto libre, así que la inicial es la de la
 * segunda palabra: en «Juan Carlos Pérez» sale «Juan C.», que tampoco revela nada.
 */
export function shortName(fullName: string): string {
  // «García López, Lucía»: con coma, el nombre va detrás
  const [before, after] = fullName.split(',');
  const words = (after?.trim() ? `${after} ${before}` : before).trim().split(/\s+/);
  const [first, ...rest] = words;
  const next = rest.find((word) => !PARTICLES.has(word.toLowerCase()));
  // Array.from: una letra con tilde combinada o un emoji no se parten por la mitad
  return next ? `${first} ${Array.from(next)[0].toUpperCase()}.` : first;
}
