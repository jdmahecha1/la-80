/**
 * ?veloz en la dirección acelera las animaciones y los subtítulos. Solo existe
 * para que las pruebas automáticas jueguen la noche completa en poco tiempo.
 */
export const VELOZ = new URLSearchParams(location.search).has('veloz');

export function escalar(ms: number): number {
  return VELOZ ? Math.max(1, ms / 25) : ms;
}

/**
 * ?ligero (y también ?veloz) dibuja sin sombras y a menor resolución. Solo es
 * para las pruebas en el servidor de GitHub, que no tiene tarjeta gráfica.
 */
export const LIGERO = VELOZ || new URLSearchParams(location.search).has('ligero');
