import { describe, expect, it } from 'vitest';
import { enlacesRotos, estadoInicial, hora, jugarAlAzar, Motor, num, pesos, type Historia } from '../src/historia/motor';

/** Historia mínima para probar el motor sin depender del guion real. */
const MINI: Historia = {
  inicio: {
    id: 'inicio',
    lineas: [{ quien: 'narrador', texto: 'Son las {hora}' }],
    opciones: [
      { texto: 'Contestar', ir: 'telefono', efecto: (e) => (e.vars['contesto'] = true), minutos: 2 },
      { texto: 'Dejarlo sonar', ir: 'silencio' },
      { texto: 'Solo si contestó', ir: 'telefono', si: (e) => Boolean(e.vars['contesto']) },
    ],
  },
  telefono: { id: 'telefono', lineas: [{ quien: 'voz', texto: 'Aló.' }], ir: 'fin' },
  silencio: { id: 'silencio', lineas: [], ir: (e) => (e.minutos > 0 ? 'fin' : 'fin') },
  fin: { id: 'fin', lineas: [], acciones: [{ tipo: 'fin' }] },
};

describe('motor', () => {
  it('formatea la hora pasando la medianoche', () => {
    expect(hora(22 * 60)).toBe('10:00 p. m.');
    expect(hora(24 * 60 + 5)).toBe('12:05 a. m.');
    expect(hora(12 * 60)).toBe('12:00 p. m.');
  });

  it('formatea pesos colombianos', () => {
    expect(pesos(12500)).toBe('$12.500');
  });

  it('interpola la hora y filtra opciones por condición', () => {
    const m = new Motor(MINI, 'inicio', estadoInicial(22 * 60));
    expect(m.lineas()[0]!.texto).toBe('Son las 10:00 p. m.');
    expect(m.opciones()).toHaveLength(2);
  });

  it('aplica efectos y minutos al elegir', () => {
    const m = new Motor(MINI, 'inicio', estadoInicial(22 * 60));
    m.elegir(0);
    expect(m.actual.id).toBe('telefono');
    expect(m.estado.vars['contesto']).toBe(true);
    expect(m.estado.minutos).toBe(22 * 60 + 2);
    m.continuar();
    expect(m.terminado).toBe(true);
  });

  it('no deja continuar si hay una decisión pendiente', () => {
    const m = new Motor(MINI, 'inicio', estadoInicial(0));
    expect(() => m.continuar()).toThrow(/espera una decisión/);
  });

  it('detecta enlaces rotos y nodos sin salida', () => {
    expect(enlacesRotos(MINI)).toEqual([]);
    const roto: Historia = { a: { id: 'a', lineas: [], ir: 'nada' }, b: { id: 'b', lineas: [] } };
    expect(enlacesRotos(roto)).toEqual(['a -> nada', 'b no tiene salida']);
  });

  it('juega al azar hasta el final', () => {
    let s = 1;
    const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 50; i++) expect(jugarAlAzar(MINI, 'inicio', estadoInicial(0), azar).terminado).toBe(true);
  });

  it('cuenta banderas como números', () => {
    const e = estadoInicial(0);
    e.vars['x'] = true;
    expect(num(e, 'x')).toBe(1);
    expect(num(e, 'y')).toBe(0);
  });
});
