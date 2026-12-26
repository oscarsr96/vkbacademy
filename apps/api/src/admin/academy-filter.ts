/**
 * Filtro para tablas que cuelgan de un alumno: solo las filas de los miembros de
 * la academia. Sin academia (SUPER_ADMIN viendo todas) no filtra. Va por la
 * membresía y no por un `academyId` propio porque la mayoría no lo tiene, y en
 * las matrículas manuales queda nulo.
 */
export function byUserAcademy(academyId?: string | null) {
  return academyId ? { user: { academyMembers: { some: { academyId } } } } : {};
}
