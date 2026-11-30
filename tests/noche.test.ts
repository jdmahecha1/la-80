import { describe, expect, it } from 'vitest';
import { enlacesRotos, estadoInicial, jugarAlAzar, Motor, num } from '../src/historia/motor';
import { HORA_INICIO, INICIO, NOCHE } from '../src/historia/noche';
import { FINALES, finalDe } from '../src/historia/finales';
import { PERSONAJES } from '../src/historia/personajes';

function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Juega eligiendo la primera opción que contenga alguno de los textos.
 * `porNodo` fija la elección en un nodo puntual (por ejemplo, una segunda llamada).
 */
function jugar(preferencias: string[], porNodo: Record<string, string> = {}): Motor {
  const m = new Motor(NOCHE, INICIO, estadoInicial(HORA_INICIO));
  for (let i = 0; i < 500 && !m.terminado; i++) {
    const ops = m.opciones();
    if (!ops.length) {
      m.continuar();
      continue;
    }
    let k = 0;
    const fija = porNodo[m.actual.id];
    for (const p of fija ? [fija, ...preferencias] : preferencias) {
      const j = ops.findIndex((o) => o.texto.includes(p));
      if (j >= 0) {
        k = j;
        break;
      }
    }
    m.elegir(k);
  }
  expect(m.terminado).toBe(true);
  return m;
}

describe('la noche en La 80', () => {
  it('no tiene enlaces rotos', () => {
    expect(enlacesRotos(NOCHE)).toEqual([]);
  });

  it('solo hablan personajes que existen', () => {
    for (const n of Object.values(NOCHE)) for (const l of n.lineas) expect(PERSONAJES[l.quien], `${n.id}: ${l.quien}`).toBeDefined();
  });

  it('no usa rayas largas en los textos', () => {
    for (const n of Object.values(NOCHE)) {
      for (const l of n.lineas) expect(l.texto, n.id).not.toMatch(/[—–]/);
      for (const o of n.opciones ?? []) expect(o.texto, n.id).not.toMatch(/[—–]/);
      if (n.tarea) expect(n.tarea.texto, n.id).not.toMatch(/[—–]/);
    }
  });

  it('cualquier camino llega a un final, y se alcanzan todos los nodos y los cuatro finales', () => {
    const nodos = new Set<string>();
    const finales = new Set<string>();
    for (let s = 1; s <= 3000; s++) {
      const m = jugarAlAzar(NOCHE, INICIO, estadoInicial(HORA_INICIO), azar(s));
      for (const id of m.recorrido) nodos.add(id);
      finales.add(finalDe(m.estado).id);
    }
    expect(Object.keys(NOCHE).filter((id) => !nodos.has(id))).toEqual([]);
    expect([...finales].sort()).toEqual(FINALES.map((f) => f.id).sort());
  });

  it('el reloj nunca retrocede y termina antes de las 6 a. m.', () => {
    for (let s = 1; s <= 300; s++) {
      const m = new Motor(NOCHE, INICIO, estadoInicial(HORA_INICIO));
      const r = azar(s);
      let antes = m.estado.minutos;
      while (!m.terminado) {
        const n = m.opciones().length;
        if (n) m.elegir(Math.floor(r() * n));
        else m.continuar();
        expect(m.estado.minutos).toBeGreaterThanOrEqual(antes);
        antes = m.estado.minutos;
      }
      expect(m.estado.minutos).toBeLessThanOrEqual(30 * 60);
    }
  });
});

describe('rutas', () => {
  it('cumplir el cuaderno y ayudar da "Amanece"', () => {
    const m = jugar(['Soy la hija', 'Déjeme ver', 'Llamo una ambulancia', 'Se acabó', 'te paso agua', 'carné', 'Dejarlo sonar', 'prender la planta'], {
      'hospital-llama': 'Contestar',
    });
    expect(num(m.estado, 'reglas_rotas')).toBe(0);
    expect(finalDe(m.estado).id).toBe('amanece');
    expect(m.recorrido).toContain('hospital');
  });

  it('venderle al carro blanco lleva a "El relevo"', () => {
    const m = jugar(['Soy la hija', 'Déjeme ver', 'Llamo una ambulancia', 'Ya le tanqueo', 'te paso agua', 'carné', 'Dejarlo sonar', 'prender la planta']);
    expect(m.estado.vars['vendio_blanco']).toBe(true);
    expect(finalDe(m.estado).id).toBe('relevo');
  });

  it('abrirle la reja a la niña lleva de una vez a "Kilómetro 80"', () => {
    const m = jugar(['Ya te abro']);
    expect(m.recorrido).toContain('nina-abre-2');
    expect(m.recorrido).not.toContain('apagon');
    expect(m.recorrido.at(-2)).toBe('final-km80');
    expect(finalDe(m.estado).id).toBe('km80');
  });

  it('salir corriendo en el apagón lleva a "Se fue la luz"', () => {
    const m = jugar(['te paso agua', 'No abro', 'Dejarlo sonar', 'Salir corriendo']);
    expect(finalDe(m.estado).id).toBe('huye');
  });

  it('sin ayudar a nadie, aunque se cumplan las reglas, no amanece del todo', () => {
    const m = jugar(['Está de vacaciones', 'Aquí no vendemos', 'Se acabó', 'Quedarse callada', 'No abro', 'Dejarlo sonar', 'prender la planta']);
    expect(num(m.estado, 'reglas_rotas')).toBe(0);
    expect(finalDe(m.estado).id).toBe('relevo');
  });
});
