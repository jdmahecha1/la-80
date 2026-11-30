/**
 * Motor de la historia: recorre un grafo de nodos con líneas de diálogo,
 * decisiones y efectos sobre el estado (la hora y lo que recuerda la noche).
 * No sabe nada de Three.js ni del DOM: la escena y la interfaz lo consultan.
 */

/** Lo que recuerda la noche: banderas y contadores con nombre. */
export type Vars = Record<string, number | boolean>;

export interface Estado {
  /** Minutos desde la medianoche anterior; pasada la medianoche sigue sumando. */
  minutos: number;
  vars: Vars;
}

export type Condicion = (e: Estado) => boolean;
export type Efecto = (e: Estado) => void;

export interface Linea {
  /** Id del personaje que habla, o 'narrador'. */
  quien: string;
  texto: string;
  si?: Condicion;
}

export interface Opcion {
  texto: string;
  ir: string;
  si?: Condicion;
  efecto?: Efecto;
  /** Minutos que cuesta la decisión. */
  minutos?: number;
}

/**
 * Lo que la escena tiene que hacer al entrar en un nodo (encender una luz,
 * hacer sonar el teléfono, que entre alguien). El motor no las interpreta,
 * salvo 'fin', que marca el final de la noche.
 */
export interface Accion {
  tipo: string;
  [dato: string]: unknown;
}

export interface Nodo {
  id: string;
  lineas: Linea[];
  /** Se le pasan a la escena al entrar en el nodo, antes de mostrar las líneas. */
  acciones?: Accion[];
  efecto?: Efecto;
  opciones?: Opcion[];
  /**
   * Algo que el jugador tiene que hacer en el mundo antes de seguir: usar un
   * objeto (el cuaderno, el surtidor, la reja) o acercarse a alguien.
   */
  tarea?: { objeto: string; texto: string };
  /** Siguiente nodo cuando no hay opciones (o una función que lo decide según el estado). */
  ir?: string | ((e: Estado) => string);
}

export type Historia = Record<string, Nodo>;

export function estadoInicial(minutos: number): Estado {
  return { minutos, vars: {} };
}

/** "11:05 p. m." a partir de minutos (pasa de la medianoche sin problema). */
export function hora(minutos: number): string {
  const m = ((Math.round(minutos) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m % 60).padStart(2, '0')} ${h24 < 12 ? 'a. m.' : 'p. m.'}`;
}

export function pesos(n: number): string {
  return `$${Math.round(n).toLocaleString('es-CO').replace(/,/g, '.')}`;
}

/** Sustituye {hora} y {var:nombre} en un texto. */
export function interpolar(texto: string, e: Estado): string {
  return texto.replace(/\{hora\}/g, hora(e.minutos)).replace(/\{var:([\w-]+)\}/g, (_, k: string) => String(e.vars[k] ?? ''));
}

export function num(e: Estado, k: string): number {
  const v = e.vars[k];
  return typeof v === 'number' ? v : v ? 1 : 0;
}

export function sumar(e: Estado, k: string, n = 1): void {
  e.vars[k] = num(e, k) + n;
}

export class Motor {
  readonly estado: Estado;
  private nodo: Nodo;
  /** Ids de nodos visitados, en orden (para depurar y para las pruebas). */
  readonly recorrido: string[] = [];

  constructor(
    private readonly historia: Historia,
    inicio: string,
    estado: Estado,
  ) {
    this.estado = estado;
    this.nodo = this.buscar(inicio);
    this.entrar();
  }

  private buscar(id: string): Nodo {
    const n = this.historia[id];
    if (!n) throw new Error(`Nodo inexistente: ${id}`);
    return n;
  }

  private entrar(): void {
    this.recorrido.push(this.nodo.id);
    this.nodo.efecto?.(this.estado);
  }

  get actual(): Nodo {
    return this.nodo;
  }

  get terminado(): boolean {
    return (this.nodo.acciones ?? []).some((a) => a.tipo === 'fin');
  }

  /** Líneas del nodo actual que cumplen su condición, ya interpoladas. */
  lineas(): Linea[] {
    return this.nodo.lineas.filter((l) => !l.si || l.si(this.estado)).map((l) => ({ ...l, texto: interpolar(l.texto, this.estado) }));
  }

  private disponibles(): Opcion[] {
    return (this.nodo.opciones ?? []).filter((o) => !o.si || o.si(this.estado));
  }

  /** Opciones disponibles ahora (las que cumplen su condición), ya interpoladas. */
  opciones(): Opcion[] {
    return this.disponibles().map((o) => ({ ...o, texto: interpolar(o.texto, this.estado) }));
  }

  /** Avanza un nodo sin opciones. */
  continuar(): void {
    if (this.disponibles().length > 0) throw new Error(`El nodo ${this.nodo.id} espera una decisión`);
    if (!this.nodo.ir) throw new Error(`El nodo ${this.nodo.id} no tiene salida`);
    const ir = typeof this.nodo.ir === 'function' ? this.nodo.ir(this.estado) : this.nodo.ir;
    this.nodo = this.buscar(ir);
    this.entrar();
  }

  /** Elige la opción i de las disponibles. */
  elegir(i: number): void {
    const o = this.disponibles()[i];
    if (!o) throw new Error(`Opción ${i} no disponible en ${this.nodo.id}`);
    o.efecto?.(this.estado);
    if (o.minutos) this.estado.minutos += o.minutos;
    this.nodo = this.buscar(o.ir);
    this.entrar();
  }
}

/** Revisa que todos los enlaces del grafo apunten a nodos que existen. */
export function enlacesRotos(h: Historia): string[] {
  const rotos: string[] = [];
  for (const n of Object.values(h)) {
    if (typeof n.ir === 'string' && !h[n.ir]) rotos.push(`${n.id} -> ${n.ir}`);
    for (const o of n.opciones ?? []) if (!h[o.ir]) rotos.push(`${n.id} -> ${o.ir}`);
    const fin = (n.acciones ?? []).some((a) => a.tipo === 'fin');
    if (!fin && !n.ir && !(n.opciones ?? []).length) rotos.push(`${n.id} no tiene salida`);
  }
  return rotos;
}

/** Juega al azar hasta el final (para las pruebas): devuelve el motor terminado. */
export function jugarAlAzar(h: Historia, inicio: string, estado: Estado, azar: () => number, max = 2000): Motor {
  const m = new Motor(h, inicio, estado);
  for (let i = 0; i < max && !m.terminado; i++) {
    const n = m.opciones().length;
    if (n) m.elegir(Math.floor(azar() * n));
    else m.continuar();
  }
  if (!m.terminado) throw new Error(`No terminó: ${m.recorrido.slice(-5).join(' > ')}`);
  return m;
}
