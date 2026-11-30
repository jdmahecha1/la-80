import type { Sonido } from './audio/sonido';
import type { Bomba } from './escena/bomba';
import { FINALES, finalDe, finalesVistos, guardarFinal } from './historia/finales';
import { estadoInicial, Motor, type Accion } from './historia/motor';
import { HORA_INICIO, INICIO, NOCHE } from './historia/noche';
import type { Interfaz } from './ui/interfaz';

/** Lo que pasa si se usa algo que no es la tarea del momento. */
const DE_PASO: Record<string, string | ((c: Controlador) => string)> = {
  cuaderno: 'Las reglas de su papá, con la letra torcida de siempre.',
  telefono: 'El teléfono está mudo. Solo zumba.',
  estante: 'Papas, galletas, pañales, aceite para motor.',
  nevera: 'La nevera zumba. Huele a gaseosa y a cartón mojado.',
  reja: (c) => (c.bomba.rejaAbajo ? 'La reja está abajo. Así se queda.' : 'La reja está arriba. A la una se baja.'),
  planta: 'La planta tiene ACPM. Ojalá no haya que prenderla.',
  wilson: '"Léase el cuaderno, Dani. En serio."',
  camion: 'El motor del camión sigue caliente.',
  'carro-viejo': 'Adentro hay un tetero tirado en el piso.',
  'carro-blanco': 'El vidrio está empañado por dentro.',
  mujer: 'La señora mece la cobija sin parar.',
  nina: 'La niña no parpadea.',
  agente: 'El chaleco brilla demasiado para la poca luz que hay.',
};

/** Conecta la historia con la bomba, la interfaz y el sonido. */
export class Controlador {
  readonly motor = new Motor(NOCHE, INICIO, estadoInicial(HORA_INICIO));
  private tareaActual: { objeto: string; listo: () => void } | null = null;
  /** El susto de abrir la reja. Lo pone main.ts, que tiene la cámara. */
  alScreamer: () => Promise<void> = async () => {};

  constructor(
    readonly bomba: Bomba,
    private readonly ui: Interfaz,
    private readonly sonido: Sonido,
    private readonly avisar: (t: string) => void,
    /** Si el jugador está adentro de la tienda (para no dejarlo encerrado afuera). */
    private readonly adentro: () => boolean,
    /** Avisa cuando cambia la tarea (para la prioridad de la mira y el marcador). */
    private readonly alCambiarTarea: (objeto: string | null) => void = () => {},
  ) {
    bomba.alUsar = (id) => this.usar(id);
    ui.alEscribir = (quien, letra) => sonido.voz(quien, letra);
  }

  /** El objeto que hay que usar ahora, si la historia está esperando una tarea. */
  get tareaPendiente(): string | null {
    return this.tareaActual?.objeto ?? null;
  }

  usar(id: string): void {
    const t = this.tareaActual;
    if (t && t.objeto === id) {
      if (id === 'reja' && !this.adentro()) {
        this.avisar('Primero entre a la tienda.');
        return;
      }
      this.tareaActual = null;
      this.ui.ponerTarea(null);
      this.alCambiarTarea(null);
      t.listo();
      return;
    }
    const d = DE_PASO[id];
    if (d) this.avisar(typeof d === 'function' ? d(this) : d);
  }

  async jugar(): Promise<void> {
    const m = this.motor;
    for (;;) {
      const nodo = m.actual;
      this.bomba.ponerHora(m.estado.minutos);
      // Después del carro blanco, la noche se pone pesada.
      if (nodo.id === 'blanco-llega') {
        this.sonido.tension(0.5);
        this.bomba.alTension(0.5);
      }
      if (nodo.id === 'reja-cerrada') {
        this.sonido.tension(1);
        this.bomba.alTension(1);
      }
      if (nodo.id === 'amanecer') this.bomba.alTension(0);
      for (const a of nodo.acciones ?? []) await this.accion(a);
      for (const l of m.lineas()) {
        if (l.quien === 'cuaderno') {
          this.sonido.pagina();
          this.ui.anotar(l.texto);
        }
        await this.ui.decir(l);
      }
      this.ui.callar();

      if (m.terminado) {
        const f = finalDe(m.estado);
        guardarFinal(f.id);
        await this.ui.telon(f.titulo, f.resumen, finalesVistos().length, FINALES.length);
        return;
      }
      if (nodo.tarea) {
        const objeto = nodo.tarea.objeto;
        this.ui.ponerTarea(nodo.tarea.texto);
        this.alCambiarTarea(objeto);
        await new Promise<void>((listo) => (this.tareaActual = { objeto, listo }));
      }
      const ops = m.opciones();
      if (ops.length) m.elegir(await this.ui.decidir(ops));
      else m.continuar();
    }
  }

  private async accion(a: Accion): Promise<void> {
    const b = this.bomba;
    const s = this.sonido;
    switch (a.tipo) {
      case 'llega': {
        const quien = String(a['quien']);
        if (quien === 'camion' || quien === 'carro-viejo') s.carro();
        await b.llega(quien);
        break;
      }
      case 'se-va': {
        const quien = String(a['quien']);
        if (quien === 'camion' || quien === 'carro-viejo') s.carro();
        await b.seVa(quien);
        break;
      }
      case 'reja':
        s.reja();
        await b.rejaCerrada(Boolean(a['cerrada']));
        break;
      case 'telefono':
        b.timbre(Boolean(a['suena']));
        s.timbre(Boolean(a['suena']));
        break;
      case 'sonido':
        s.efecto(String(a['nombre']));
        break;
      case 'parpadeo':
        b.parpadeo();
        break;
      case 'apagon':
        s.apagon();
        b.luz(false);
        break;
      case 'luz':
        s.planta();
        b.luz(true);
        break;
      case 'susto': {
        const cual = String(a['cual']);
        if (cual === 'pasos') s.pasos();
        else s.susto();
        await b.susto(cual);
        break;
      }
      case 'amanecer':
        s.amanecer();
        b.amanecer();
        break;
      case 'cuaderno':
        s.pagina();
        break;
      case 'mover':
        b.mover(String(a['quien']));
        break;
      case 'screamer':
        s.screamer();
        await this.alScreamer();
        this.ui.negro();
        break;
      case 'carro-lejos':
        b.carroLejos(Boolean(a['ver']));
        break;
      case 'huir':
        this.ui.negro();
        break;
    }
  }
}
