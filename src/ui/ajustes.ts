/**
 * Las opciones del jugador: brillo, sensibilidad del mouse, volumen y calidad.
 * Se guardan en el navegador y se aplican al instante.
 */

export interface Ajustes {
  /** 0.7 (más oscuro) a 1.8 (mucho más claro). */
  brillo: number;
  /** Multiplica la sensibilidad del mouse: 0.4 a 2. */
  sensibilidad: number;
  /** 0 a 1. */
  volumen: number;
  /** Con sombras (alta) o sin ellas (baja, para computadores lentos). */
  calidad: 'alta' | 'baja';
}

const CLAVE = 'la80:ajustes';
export const POR_DEFECTO: Ajustes = { brillo: 1, sensibilidad: 1, volumen: 0.8, calidad: 'alta' };

export function cargarAjustes(): Ajustes {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Ajustes>;
    const num = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && v >= min && v <= max ? v : def);
    return {
      brillo: num(g.brillo, 0.7, 1.8, POR_DEFECTO.brillo),
      sensibilidad: num(g.sensibilidad, 0.4, 2, POR_DEFECTO.sensibilidad),
      volumen: num(g.volumen, 0, 1, POR_DEFECTO.volumen),
      calidad: g.calidad === 'baja' ? 'baja' : 'alta',
    };
  } catch {
    return { ...POR_DEFECTO };
  }
}

function guardar(a: Ajustes): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(a));
  } catch {
    // Sin almacenamiento: las opciones valen solo para esta visita.
  }
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Conecta el panel de opciones. `aplicar` recibe los ajustes cada vez que cambian. */
export function panelAjustes(aplicar: (a: Ajustes) => void): { abrir: () => void } {
  const a = cargarAjustes();
  const panel = $('ajustes');
  const desliz = (id: keyof Ajustes, mostrar: (v: number) => string) => {
    const input = $<HTMLInputElement>(`aj-${id}`);
    const valor = $(`aj-${id}-valor`);
    input.value = String(a[id]);
    valor.textContent = mostrar(Number(input.value));
    input.addEventListener('input', () => {
      (a[id] as number) = Number(input.value);
      valor.textContent = mostrar(a[id] as number);
      guardar(a);
      aplicar(a);
    });
  };
  desliz('brillo', (v) => `${Math.round(v * 100)} %`);
  desliz('sensibilidad', (v) => `${Math.round(v * 100)} %`);
  desliz('volumen', (v) => `${Math.round(v * 100)} %`);
  const calidad = $<HTMLSelectElement>('aj-calidad');
  calidad.value = a.calidad;
  calidad.addEventListener('change', () => {
    a.calidad = calidad.value === 'baja' ? 'baja' : 'alta';
    guardar(a);
    aplicar(a);
  });
  $('aj-cerrar').addEventListener('click', (e) => {
    e.stopPropagation();
    panel.hidden = true;
  });
  panel.addEventListener('click', (e) => e.stopPropagation());
  aplicar(a);
  return {
    abrir: () => {
      panel.hidden = false;
    },
  };
}
