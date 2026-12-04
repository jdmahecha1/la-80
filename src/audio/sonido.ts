/**
 * Todo el sonido de La 80 se genera con Web Audio: no hay archivos.
 * Ambiente (viento, grillos, zumbido del neón), voces por personaje,
 * teléfono, perros, golpes, reja, pasos, planta, carros y sustos.
 */

const VOCES: Record<string, { base: number; onda: OscillatorType; brillo: number; telefono?: boolean }> = {
  daniela: { base: 260, onda: 'triangle', brillo: 1600 },
  wilson: { base: 150, onda: 'triangle', brillo: 1100 },
  octavio: { base: 120, onda: 'triangle', brillo: 900 },
  mujer: { base: 240, onda: 'sine', brillo: 1500 },
  blanco: { base: 82, onda: 'sine', brillo: 500 },
  nina: { base: 340, onda: 'sine', brillo: 1300 },
  agente: { base: 135, onda: 'triangle', brillo: 1000 },
  papa: { base: 125, onda: 'square', brillo: 1300, telefono: true },
  enfermera: { base: 230, onda: 'square', brillo: 1500, telefono: true },
};
const VOCAL: Record<string, number> = { a: 0, e: 2, i: 4, o: -2, u: -4, á: 3, é: 4, í: 5, ó: 1, ú: -1 };

export class Sonido {
  private ctx?: AudioContext;
  private maestro!: GainNode;
  private neon?: GainNode;
  private dron?: GainNode;
  private timbreReloj = 0;
  private ultimaVoz = 0;
  private silaba = 0;
  private grillos = 0;
  private latido = 0;

  private vol = 0.8;

  /** Volumen general, de 0 a 1 (opciones). */
  volumen(v: number): void {
    this.vol = v;
    if (this.ctx) this.maestro.gain.setTargetAtTime(0.9 * v, this.ctx.currentTime, 0.05);
  }

  iniciar(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.maestro = this.ctx.createGain();
    this.maestro.gain.value = 0.9 * this.vol;
    this.maestro.connect(this.ctx.destination);
    this.ambiente();
  }

  private get t(): number {
    return this.ctx?.currentTime ?? 0;
  }

  private ruido(seg: number, marron = false): AudioBuffer {
    const ctx = this.ctx!;
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seg), ctx.sampleRate);
    const d = b.getChannelData(0);
    let u = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (marron) {
        u = (u + 0.02 * w) / 1.02;
        d[i] = u * 3.5;
      } else d[i] = w;
    }
    return b;
  }

  /** Una nota con envolvente rápida, para casi todo. */
  private nota(f: number, dur: number, vol: number, onda: OscillatorType = 'sine', cuando = 0, filtro?: number, f2?: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = this.t + cuando;
    const o = ctx.createOscillator();
    o.type = onda;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let salida: AudioNode = o;
    if (filtro) {
      const fil = ctx.createBiquadFilter();
      fil.type = 'lowpass';
      fil.frequency.value = filtro;
      o.connect(fil);
      salida = fil;
    }
    salida.connect(g).connect(this.maestro);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Un golpe de ruido filtrado (pasos, golpes, chirridos). */
  private golpe(dur: number, vol: number, tipo: BiquadFilterType, f: number, cuando = 0, q = 1): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = this.t + cuando;
    const src = ctx.createBufferSource();
    src.buffer = this.ruido(dur + 0.05);
    const fil = ctx.createBiquadFilter();
    fil.type = tipo;
    fil.frequency.value = f;
    fil.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fil).connect(g).connect(this.maestro);
    src.start(t);
  }

  private ambiente(): void {
    const ctx = this.ctx!;
    // Viento de montaña.
    const viento = ctx.createBufferSource();
    viento.buffer = this.ruido(6, true);
    viento.loop = true;
    const fv = ctx.createBiquadFilter();
    fv.type = 'lowpass';
    fv.frequency.value = 500;
    const gv = ctx.createGain();
    gv.gain.value = 0.16;
    viento.connect(fv).connect(gv).connect(this.maestro);
    viento.start();
    // Zumbido del neón.
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 60;
    const fn = ctx.createBiquadFilter();
    fn.type = 'bandpass';
    fn.frequency.value = 120;
    fn.Q.value = 4;
    this.neon = ctx.createGain();
    this.neon.gain.value = 0.035;
    o.connect(fn).connect(this.neon).connect(this.maestro);
    o.start();
    // Grillos: chirridos cortos y agudos de vez en cuando.
    this.grillos = window.setInterval(() => {
      if (Math.random() < 0.6) for (let i = 0; i < 3; i++) this.nota(4300 + Math.random() * 300, 0.04, 0.012, 'sine', i * 0.07);
    }, 900);
  }

  /** Sube la tensión: un zumbido grave que no se va. */
  tension(nivel: number): void {
    if (!this.ctx) return;
    if (!this.dron) {
      const ctx = this.ctx;
      this.dron = ctx.createGain();
      this.dron.gain.value = 0;
      for (const f of [55, 55.7, 82.4]) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.connect(this.dron);
        o.start();
      }
      this.dron.connect(this.maestro);
    }
    this.dron.gain.setTargetAtTime(0.05 * nivel, this.t, 2);
    // Con la reja abajo se empieza a oír el corazón, bajito.
    window.clearInterval(this.latido);
    if (nivel >= 1)
      this.latido = window.setInterval(() => {
        this.nota(52, 0.16, 0.18, 'sine', 0, 180);
        this.nota(48, 0.16, 0.12, 'sine', 0.24, 180);
      }, 1050);
  }

  private radioBus?: GainNode;
  private radioReloj = 0;

  /**
   * El radio del mostrador: un bolero de guitarra por un parlante chiquito,
   * con estática. Suena bajito, de fondo.
   */
  radio(prendido: boolean): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    window.clearInterval(this.radioReloj);
    if (!this.radioBus) {
      this.radioBus = ctx.createGain();
      const pb = ctx.createBiquadFilter();
      pb.type = 'bandpass';
      pb.frequency.value = 1300;
      pb.Q.value = 0.8;
      this.radioBus.connect(pb).connect(this.maestro);
      // Estática.
      const est = ctx.createBufferSource();
      est.buffer = this.ruido(3);
      est.loop = true;
      const ge = ctx.createGain();
      ge.gain.value = 0.05;
      est.connect(ge).connect(this.radioBus);
      est.start();
    }
    this.radioBus.gain.setTargetAtTime(prendido ? 0.9 : 0, this.t, 0.08);
    if (!prendido) return;
    // Bolero en la menor: Am, Dm, G, C, F, E, Am.
    const acordes = [
      [220, 261.6, 329.6],
      [146.8, 220, 293.7],
      [196, 246.9, 293.7],
      [130.8, 196, 261.6],
      [174.6, 220, 261.6],
      [164.8, 207.7, 246.9],
      [220, 261.6, 329.6],
    ];
    let k = 0;
    const compas = () => {
      const a = acordes[k++ % acordes.length]!;
      a.forEach((f, i) => this.notaEn(this.radioBus!, f, 1.1, 0.12, 'triangle', i * 0.26));
      this.notaEn(this.radioBus!, a[0]! / 2, 1.6, 0.14, 'triangle', 0);
      this.notaEn(this.radioBus!, a[2]! * 2, 0.5, 0.05, 'sine', 0.9);
    };
    compas();
    this.radioReloj = window.setInterval(compas, 1500);
  }

  /** Igual que nota(), pero hacia otro destino (el radio). */
  private notaEn(destino: AudioNode, f: number, dur: number, vol: number, onda: OscillatorType, cuando: number): void {
    if (!this.ctx) return;
    const t = this.t + cuando;
    const o = this.ctx.createOscillator();
    o.type = onda;
    o.frequency.value = f;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(destino);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Un solo timbre del teléfono, y silencio. */
  timbreSuelto(): void {
    for (let i = 0; i < 16; i++) {
      this.nota(1180, 0.045, 0.08, 'triangle', i * 0.025);
      this.nota(1480, 0.045, 0.045, 'triangle', i * 0.025);
    }
  }

  /** Un carro que pasa lejos por la vía. */
  carroLejos(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(40, this.t);
    o.frequency.linearRampToValueAtTime(58, this.t + 3.5);
    o.frequency.linearRampToValueAtTime(36, this.t + 7);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.t);
    g.gain.exponentialRampToValueAtTime(0.06, this.t + 3.5);
    g.gain.exponentialRampToValueAtTime(0.0001, this.t + 7);
    o.connect(f).connect(g).connect(this.maestro);
    o.start();
    o.stop(this.t + 7.1);
  }

  /** Una pisada: baldosa adentro, concreto afuera. */
  paso(adentro: boolean): void {
    this.golpe(0.07, adentro ? 0.09 : 0.11, 'bandpass', adentro ? 1500 : 650, 0, 1.4);
  }

  voz(quien: string, letra: string): void {
    if (!this.ctx) return;
    const l = letra.toLowerCase();
    if (!/[a-záéíóúñü0-9]/.test(l) || this.t - this.ultimaVoz < 0.07) return;
    this.silaba++;
    if (quien === 'narrador' || quien === 'cuaderno') {
      // Máquina de escribir suave.
      if (this.silaba % 2) return;
      this.ultimaVoz = this.t;
      this.golpe(0.03, quien === 'cuaderno' ? 0.07 : 0.04, 'bandpass', 2600 + Math.random() * 800, 0, 3);
      return;
    }
    const v = VOCES[quien];
    if (!v) return;
    const vocal = VOCAL[l];
    if (vocal === undefined && this.silaba % 3) return;
    this.ultimaVoz = this.t;
    const f = v.base * 2 ** (((vocal ?? 0) + (Math.random() - 0.5) * 1.5) / 12);
    this.nota(f, 0.09, v.telefono ? 0.05 : 0.09, v.onda, 0, v.brillo);
  }

  /** El timbre de un teléfono viejo: campanilla que vibra, dos veces, y silencio. */
  timbre(suena: boolean): void {
    window.clearInterval(this.timbreReloj);
    if (!suena || !this.ctx) return;
    const ring = () => {
      for (let k = 0; k < 2; k++)
        for (let i = 0; i < 16; i++) {
          this.nota(1180, 0.045, 0.09, 'triangle', k * 0.45 + i * 0.025);
          this.nota(1480, 0.045, 0.05, 'triangle', k * 0.45 + i * 0.025);
        }
    };
    ring();
    this.timbreReloj = window.setInterval(ring, 2600);
  }

  efecto(nombre: string): void {
    if (!this.ctx) return;
    if (nombre === 'aullido') {
      for (const [d, vol, f] of [
        [0, 0.05, 520],
        [2.2, 0.08, 600],
      ] as const) {
        this.nota(f, 2.2, vol, 'sine', d, 1200, f * 1.5);
        this.nota(f * 1.5, 1.4, vol * 0.6, 'sine', d + 0.8, 1200, f * 0.9);
      }
    } else if (nombre === 'golpes') {
      for (let i = 0; i < 3; i++) {
        this.golpe(0.25, 0.4, 'lowpass', 300, i * 0.75);
        this.golpe(0.4, 0.12, 'bandpass', 2200, i * 0.75 + 0.01, 8);
      }
    }
  }

  reja(): void {
    this.golpe(1.3, 0.12, 'bandpass', 1600, 0, 6);
    for (let i = 0; i < 10; i++) this.golpe(0.05, 0.08, 'bandpass', 2400, i * 0.12, 10);
    this.golpe(0.3, 0.3, 'lowpass', 200, 1.25);
  }

  pasos(): void {
    for (let i = 0; i < 6; i++) this.golpe(0.07, 0.25, 'bandpass', 700, 0.3 + i * 0.42, 2);
  }

  carro(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(48, this.t);
    o.frequency.linearRampToValueAtTime(70, this.t + 2.5);
    o.frequency.linearRampToValueAtTime(38, this.t + 5);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 220;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.t);
    g.gain.exponentialRampToValueAtTime(0.12, this.t + 2.5);
    g.gain.exponentialRampToValueAtTime(0.0001, this.t + 5.2);
    o.connect(f).connect(g).connect(this.maestro);
    o.start();
    o.stop(this.t + 5.3);
  }

  apagon(): void {
    this.golpe(0.4, 0.5, 'lowpass', 120);
    this.neon?.gain.setTargetAtTime(0, this.t, 0.05);
  }

  planta(): void {
    if (!this.ctx) return;
    // Tose dos veces y arranca.
    this.golpe(0.2, 0.4, 'lowpass', 180, 0);
    this.golpe(0.2, 0.4, 'lowpass', 180, 0.5);
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 42;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 160;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.t + 1);
    g.gain.exponentialRampToValueAtTime(0.05, this.t + 1.6);
    o.connect(f).connect(g).connect(this.maestro);
    o.start(this.t + 1);
    this.neon?.gain.setTargetAtTime(0.035, this.t + 1.6, 0.2);
  }

  /** El golpe de los sustos: un acorde que choca y un latigazo de ruido. */
  susto(): void {
    for (const f of [220, 233, 311, 466]) this.nota(f, 1.4, 0.07, 'sawtooth', 0, 2400, f * 0.7);
    this.golpe(0.6, 0.35, 'highpass', 1800);
  }

  /** El grito del screamer: fuerte y de golpe. */
  screamer(): void {
    window.clearInterval(this.latido);
    this.radio(false);
    this.golpe(0.9, 0.9, 'highpass', 900);
    this.golpe(0.5, 0.8, 'lowpass', 300);
    for (const f of [180, 191, 254, 377, 512]) this.nota(f, 1.1, 0.16, 'sawtooth', 0, 3200, f * 0.55);
    this.nota(70, 1.4, 0.4, 'sine', 0, 300, 35);
  }

  amanecer(): void {
    this.tension(0);
    window.clearInterval(this.grillos);
    for (let i = 0; i < 6; i++) this.nota(2600 + Math.random() * 900, 0.12, 0.02, 'sine', 1 + i * 0.8 + Math.random(), undefined, 3200);
  }

  pagina(): void {
    this.golpe(0.25, 0.08, 'highpass', 3000);
  }
}
