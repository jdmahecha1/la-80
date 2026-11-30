import type { Estado } from './motor';

export interface Final {
  id: string;
  titulo: string;
  resumen: string;
}

export const FINALES: Final[] = [
  { id: 'amanece', titulo: 'Amanece', resumen: 'Cumpliste el cuaderno y no dejaste sola a la gente que de verdad lo necesitaba.' },
  { id: 'relevo', titulo: 'El relevo', resumen: 'Saliste viva, pero la noche te cobró algo. Ahora el turno es tuyo.' },
  { id: 'km80', titulo: 'Kilómetro 80', resumen: 'Le abriste la reja a quien no debías.' },
  { id: 'huye', titulo: 'Se fue la luz', resumen: 'Dejaste la bomba sola en la oscuridad.' },
];

/** Qué final le tocó a esta noche, según la marca que dejó el último nodo. */
export function finalDe(e: Estado): Final {
  const id = e.vars['final_amanece'] ? 'amanece' : e.vars['final_km80'] ? 'km80' : e.vars['final_huye'] ? 'huye' : 'relevo';
  return FINALES.find((f) => f.id === id)!;
}

const CLAVE = 'la80:finales';

export function finalesVistos(): string[] {
  try {
    const l = JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as unknown;
    return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function guardarFinal(id: string): void {
  try {
    const l = finalesVistos();
    if (!l.includes(id)) localStorage.setItem(CLAVE, JSON.stringify([...l, id]));
  } catch {
    // Sin almacenamiento: la galería no recuerda.
  }
}
