/** Quién habla en la historia. El color se usa en el nombre del subtítulo. */
export interface Personaje {
  id: string;
  nombre: string;
  color: string;
}

export const PERSONAJES: Record<string, Personaje> = {
  narrador: { id: 'narrador', nombre: '', color: '#b9b4a6' },
  daniela: { id: 'daniela', nombre: 'Daniela', color: '#e8d27a' },
  cuaderno: { id: 'cuaderno', nombre: 'El cuaderno', color: '#c9b892' },
  wilson: { id: 'wilson', nombre: 'Wilson', color: '#9fc4a8' },
  octavio: { id: 'octavio', nombre: 'Don Octavio', color: '#d9a46a' },
  mujer: { id: 'mujer', nombre: 'La señora', color: '#c99ab8' },
  blanco: { id: 'blanco', nombre: '???', color: '#d8dce4' },
  nina: { id: 'nina', nombre: 'La niña', color: '#a9c4e0' },
  agente: { id: 'agente', nombre: 'El agente', color: '#c9c070' },
  papa: { id: 'papa', nombre: 'Papá', color: '#e0b090' },
  enfermera: { id: 'enfermera', nombre: 'La enfermera', color: '#a8d0d0' },
};
