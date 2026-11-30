import type { Linea, Opcion } from '../historia/motor';
import { PERSONAJES } from '../historia/personajes';
import { escalar } from '../tiempo';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/**
 * Subtítulos, decisiones, la tarea del momento y el telón del final.
 * Todo se maneja con el teclado para no soltar el mouse: Espacio o Enter
 * pasan el texto y las teclas 1 a 4 eligen.
 */
export class Interfaz {
  private sub = $('subtitulo');
  private quien = $('sub-quien');
  private texto = $('sub-texto');
  private opciones = $('opciones');
  private tarea = $('tarea');
  private saltar?: () => void;
  private elegir?: (i: number) => void;
  /** Se llama con cada letra que aparece (para las voces). */
  alEscribir?: (quien: string, letra: string) => void;
  /** Con el juego en pausa, los subtítulos no avanzan. */
  pausa = false;
  private notas: string[] = [];

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyQ' && this.notas.length && !this.pausa) {
        const h = $('hoja');
        h.hidden = !h.hidden;
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (this.saltar) {
          e.preventDefault();
          this.saltar();
        }
      }
      const n = Number(e.key);
      if (this.elegir && n >= 1 && n <= 9) {
        const b = this.opciones.querySelectorAll('button')[n - 1] as HTMLButtonElement | undefined;
        if (b) {
          e.preventDefault();
          b.click();
        }
      }
    });
  }

  /** Muestra una línea, la escribe letra por letra y espera a que se lea. */
  decir(l: Linea): Promise<void> {
    const p = PERSONAJES[l.quien];
    this.sub.hidden = false;
    this.sub.dataset['quien'] = l.quien;
    this.quien.textContent = p?.nombre ?? '';
    this.quien.style.color = p?.color ?? '';
    this.texto.textContent = '';
    this.sub.classList.remove('listo');
    const letras = [...l.texto];
    return new Promise((ok) => {
      let i = 0;
      let reloj = 0;
      let espera = 0;
      const fin = () => {
        window.clearInterval(reloj);
        window.clearInterval(espera);
        this.saltar = undefined;
        ok();
      };
      const completo = () => {
        window.clearInterval(reloj);
        this.texto.textContent = l.texto;
        this.sub.classList.add('listo');
        // Se queda en pantalla lo suficiente para leerlo (sin contar la pausa), o hasta que se pase.
        this.saltar = fin;
        let resta = escalar(Math.max(1600, l.texto.length * 45));
        espera = window.setInterval(() => {
          if (!this.pausa) resta -= 50;
          if (resta <= 0) fin();
        }, 50);
      };
      this.saltar = completo;
      reloj = window.setInterval(
        () => {
          if (this.pausa) return;
          i++;
          this.alEscribir?.(l.quien, letras[i - 1] ?? '');
          this.texto.textContent = letras.slice(0, i).join('');
          if (i >= letras.length) completo();
        },
        escalar(24),
      );
    });
  }

  /** Guarda una línea del cuaderno para poder releerla con Q. */
  anotar(texto: string): void {
    if (this.notas.includes(texto)) return;
    this.notas.push(texto);
    $('pista-q').hidden = false;
    // El título ya está escrito en la hoja.
    if (texto.startsWith('Turno de noche')) return;
    const regla = /^(Uno|Dos|Tres|Cuatro)\. (.*)$/.exec(texto);
    if (regla) {
      const li = document.createElement('li');
      li.textContent = regla[2]!;
      $('hoja-reglas').append(li);
      return;
    }
    // Una regla que se repite durante la noche no se vuelve a anotar.
    if ([...$('hoja-reglas').children].some((li) => li.textContent === texto)) return;
    if (texto.startsWith('Lo demás')) {
      $('hoja-extra').textContent = texto;
      return;
    }
    const li = document.createElement('li');
    li.textContent = texto;
    $('hoja-notas').append(li);
    $('hoja-notas-titulo').hidden = false;
  }

  callar(): void {
    this.sub.hidden = true;
  }

  decidir(ops: Opcion[]): Promise<number> {
    return new Promise((ok) => {
      const botones = ops.map((o, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        const n = document.createElement('span');
        n.className = 'num';
        n.textContent = String(i + 1);
        const t = document.createElement('span');
        t.textContent = o.texto;
        b.append(n, t);
        b.addEventListener('click', () => {
          this.elegir = undefined;
          this.opciones.replaceChildren();
          this.opciones.hidden = true;
          ok(i);
        });
        return b;
      });
      const guia = document.createElement('p');
      guia.className = 'guia-opciones';
      guia.textContent = `Elige con las teclas ${ops.map((_, i) => i + 1).join(', ').replace(/, (\d)$/, ' o $1')}`;
      this.opciones.replaceChildren(guia, ...botones);
      this.opciones.hidden = false;
      this.elegir = ok;
    });
  }

  ponerTarea(texto: string | null): void {
    this.tarea.hidden = !texto;
    $('tarea-texto').textContent = texto ?? '';
  }

  /** Telón negro del final con el título, y el botón para volver a jugar. */
  async telon(titulo: string, resumen: string, vistos: number, total: number): Promise<void> {
    this.callar();
    this.ponerTarea(null);
    document.exitPointerLock?.();
    const t = $('telon');
    t.hidden = false;
    await new Promise((ok) => window.setTimeout(ok, 30));
    t.classList.add('negro');
    await new Promise((ok) => window.setTimeout(ok, escalar(2600)));
    $('final-titulo').textContent = titulo;
    $('final-resumen').textContent = resumen;
    $('final-vistos').textContent = `Finales encontrados: ${vistos} de ${total}`;
    $('final-caja').classList.add('visible');
  }

  /** Fundido a negro rápido (cuando Daniela sale corriendo). */
  negro(): void {
    const t = $('telon');
    t.hidden = false;
    requestAnimationFrame(() => t.classList.add('negro'));
  }
}
