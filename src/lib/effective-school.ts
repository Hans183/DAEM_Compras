/**
 * Establecimiento por el que se filtra. Se calcula en cada render: tras recargar la página la sesión
 * llega después del primer render, y un Observador no debe quedar viendo todos los establecimientos.
 */
export function effectiveSchool(
  user: { role?: string[]; dependencia?: string } | null | undefined,
  selected: string,
): string {
  return user?.role?.includes("Observador") && user.dependencia ? user.dependencia : selected;
}
