import { num, sumar, type Estado, type Historia } from './motor';

/**
 * La noche en La 80, la bomba del kilómetro 80. Daniela cubre el turno de su
 * papá, Hernán, que amaneció enfermo. Él le dejó un cuaderno con reglas.
 *
 * Por esta vía anda desde hace años el hombre del carro blanco, que se lleva
 * gente. Hernán descubrió que siempre tanquea en La 80 antes de hacerlo:
 * sin gasolina no alcanza a llegar a ningún otro pueblo. La niña de la reja
 * es una de las que se llevó; el "agente" que pide abrir es él mismo.
 *
 * Las decisiones dejan marcas en `vars`:
 * - reglas_rotas: cuántas reglas del cuaderno rompió.
 * - humanidad: cuántas veces no dejó solo a alguien que sí necesitaba ayuda.
 * - reja_abierta: si le abrió la reja a alguien después de la una.
 */

export const INICIO = 'inicio';
export const HORA_INICIO = 22 * 60;

/** Pone el reloj a una hora de la noche (después de medianoche suma 24 h). */
const a = (h: number, m: number) => (e: Estado) => {
  e.minutos = (h < 12 ? h + 24 : h) * 60 + m;
};
const v = (k: string) => (e: Estado) => Boolean(e.vars[k]);
const marcar =
  (...ks: string[]) =>
  (e: Estado) => {
    for (const k of ks) e.vars[k] = true;
  };
const humano = (k: string) => (e: Estado) => {
  if (!e.vars[k]) sumar(e, 'humanidad');
  e.vars[k] = true;
};
const rompe = (k: string) => (e: Estado) => {
  if (!e.vars[k]) sumar(e, 'reglas_rotas');
  e.vars[k] = true;
};
const todo =
  (...fs: ((e: Estado) => void)[]) =>
  (e: Estado) => {
    for (const f of fs) f(e);
  };

export const NOCHE: Historia = {
  // ── 10:00 p. m. Entrega de turno ────────────────────────────
  inicio: {
    id: 'inicio',
    efecto: a(22, 0),
    lineas: [
      { quien: 'wilson', texto: 'Bueno, Dani, la dejo. La caja está cuadrada, la planta tiene ACPM y el cuaderno de su papá está en el mostrador.' },
      { quien: 'wilson', texto: 'Ese cuaderno léalo. Yo llevo ocho años aquí y nunca he hecho una noche. Ni pienso.' },
      { quien: 'daniela', texto: '¿Y qué tiene el cuaderno?' },
      { quien: 'wilson', texto: 'Pregúntele a su papá cuando despierte.' },
      { quien: 'wilson', texto: 'Y si se aburre, prenda el radio del mostrador. La noche es larga.' },
    ],
    ir: 'wilson-se-va',
  },
  'wilson-se-va': {
    id: 'wilson-se-va',
    acciones: [{ tipo: 'se-va', quien: 'wilson' }],
    lineas: [{ quien: 'daniela', texto: 'Bueno, Dani. Siete horas. Primero el cuaderno.' }],
    tarea: { objeto: 'cuaderno', texto: 'Leer el cuaderno de turno que está sobre el mostrador' },
    ir: 'cuaderno',
  },
  cuaderno: {
    id: 'cuaderno',
    acciones: [{ tipo: 'cuaderno', pagina: 'reglas' }],
    lineas: [
      { quien: 'cuaderno', texto: 'Turno de noche. La 80. Reglas.' },
      { quien: 'cuaderno', texto: 'Uno. Cierre la reja a la una en punto. Después no la abra, así le hablen bonito.' },
      { quien: 'cuaderno', texto: 'Dos. Al carro blanco sin placas no le venda gasolina. Dígale que se acabó. Y nunca le dé la espalda.' },
      { quien: 'cuaderno', texto: 'Tres. Si el teléfono suena a las 3:10, no conteste.' },
      { quien: 'cuaderno', texto: 'Cuatro. Si se va la luz, prenda la planta. No se quede a oscuras.' },
      { quien: 'cuaderno', texto: 'Lo demás es atender bien, que la gente de la vía viene cansada.' },
      { quien: 'daniela', texto: 'Mi papá escribiendo reglas. Él, que no lee ni el periódico.' },
    ],
    ir: 'octavio-llega',
  },

  // ── 10:25 p. m. Don Octavio ─────────────────────────────────
  'octavio-llega': {
    id: 'octavio-llega',
    efecto: a(22, 25),
    acciones: [{ tipo: 'llega', quien: 'camion' }],
    lineas: [{ quien: 'daniela', texto: 'El primer cliente. Ese pito lo conozco.' }],
    tarea: { objeto: 'camion', texto: 'Salir a atender el camión en el surtidor' },
    ir: 'octavio',
  },
  octavio: {
    id: 'octavio',
    lineas: [{ quien: 'octavio', texto: '¡Epa! ¿Y usted quién es? ¿Dónde está Hernán?' }],
    opciones: [
      { texto: 'Soy la hija. Mi papá está en el hospital, amaneció mal.', ir: 'octavio-sabe', efecto: humano('octavio_sabe') },
      { texto: 'Está de vacaciones. Yo lo reemplazo.', ir: 'octavio-mentira' },
    ],
  },
  'octavio-sabe': {
    id: 'octavio-sabe',
    lineas: [
      { quien: 'octavio', texto: 'Ay, no me diga. Ese hombre es un roble, ya va a salir.' },
      { quien: 'octavio', texto: 'Mañana paso por el hospital y le llevo un kumis, que es lo único que le gusta de la vida.' },
      { quien: 'octavio', texto: 'Y oiga, mija: ¿Hernán le contó lo del carro blanco?' },
      { quien: 'octavio', texto: 'Ese carro anda por esta vía hace como quince años. Cada vez que aparece, al otro día alguien no llega a la casa.' },
      { quien: 'octavio', texto: 'Si viene, haga lo que dice el cuaderno. Sin preguntar nada.' },
    ],
    ir: 'octavio-se-va',
  },
  'octavio-mentira': {
    id: 'octavio-mentira',
    lineas: [
      { quien: 'octavio', texto: '¿Hernán de vacaciones? Veinte años y nunca ha cogido vacaciones.' },
      { quien: 'octavio', texto: 'Bueno, cada uno con lo suyo. Pero si viene un carro blanco sin placas, no le venda. Esa gente se lleva gente.' },
    ],
    ir: 'octavio-se-va',
  },
  'octavio-se-va': {
    id: 'octavio-se-va',
    acciones: [{ tipo: 'se-va', quien: 'camion' }],
    lineas: [{ quien: 'daniela', texto: '¿Quince años? ¿Y mi papá aquí, solo, todas las noches?' }],
    ir: 'nevera',
  },

  // ── 11:05 p. m. Rutina ──────────────────────────────────────
  nevera: {
    id: 'nevera',
    efecto: a(23, 5),
    lineas: [{ quien: 'daniela', texto: 'La nevera está medio vacía. Toca surtir antes de que llegue alguien.' }],
    tarea: { objeto: 'nevera', texto: 'Surtir la nevera de la tienda' },
    ir: 'perros',
  },
  perros: {
    id: 'perros',
    acciones: [{ tipo: 'sonido', nombre: 'aullido' }],
    lineas: [{ quien: 'daniela', texto: '...Son perros, Dani. Son perros.' }],
    ir: 'pareja-llega',
  },

  // ── 11:50 p. m. La señora del bebé ──────────────────────────
  'pareja-llega': {
    id: 'pareja-llega',
    efecto: a(23, 50),
    acciones: [{ tipo: 'llega', quien: 'carro-viejo' }, { tipo: 'llega', quien: 'mujer' }],
    lineas: [{ quien: 'mujer', texto: '¡Señorita! ¡Señorita, ayúdeme!' }],
    tarea: { objeto: 'mujer', texto: 'Atender a la señora que entró a la tienda' },
    ir: 'pareja',
  },
  pareja: {
    id: 'pareja',
    lineas: [{ quien: 'mujer', texto: 'Buenas, señorita. ¿Tiene acetaminofén para niño? Está ardiendo en fiebre y no llora. No llora nada.' }],
    opciones: [
      { texto: 'Déjeme ver al niño.', ir: 'pareja-mirar' },
      { texto: 'Solo tengo para adulto. El hospital del pueblo queda a veinte minutos.', ir: 'pareja-hospital' },
      { texto: 'Aquí no vendemos droga, señora.', ir: 'pareja-nada' },
    ],
  },
  'pareja-mirar': {
    id: 'pareja-mirar',
    lineas: [
      { quien: 'narrador', texto: 'Daniela levanta la punta de la cobija. El bebé respira rápido, con los labios secos, y la mira sin parpadear.' },
      { quien: 'daniela', texto: 'Eso es deshidratación. Así me llevó mi papá una vez al hospital.' },
    ],
    opciones: [
      { texto: 'Llamo una ambulancia ya, y le doy suero mientras llega.', ir: 'pareja-llamar', minutos: 20, efecto: humano('ayudo_pareja') },
      { texto: 'Váyase al hospital del pueblo, rápido.', ir: 'pareja-hospital' },
    ],
  },
  'pareja-llamar': {
    id: 'pareja-llamar',
    lineas: [{ quien: 'mujer', texto: '¿Usted haría eso? Dios se lo pague, mija.' }],
    tarea: { objeto: 'telefono', texto: 'Llamar a la ambulancia con el teléfono del mostrador' },
    ir: 'pareja-suero',
  },
  'pareja-suero': {
    id: 'pareja-suero',
    lineas: [
      { quien: 'daniela', texto: 'Aló, ¿emergencias? Un bebé deshidratado en la bomba La 80, kilómetro 80. Sí. Aquí los espero.' },
      { quien: 'daniela', texto: 'Veinte minutos. El suero está en la estantería, abajo.' },
    ],
    tarea: { objeto: 'estante', texto: 'Buscar el suero oral en la estantería' },
    ir: 'pareja-dar',
  },
  'pareja-dar': {
    id: 'pareja-dar',
    lineas: [{ quien: 'daniela', texto: 'Aquí está. A cucharaditas, despacio.' }],
    tarea: { objeto: 'mujer', texto: 'Darle el suero al bebé' },
    ir: 'pareja-ayuda',
  },
  'pareja-ayuda': {
    id: 'pareja-ayuda',
    lineas: [
      { quien: 'narrador', texto: 'Una cucharadita. Otra. A los diez minutos el bebé abre la boca y llora. Por fin llora.' },
      { quien: 'mujer', texto: '¡Lloró! ¡Mi amor, lloró!' },
      { quien: 'narrador', texto: 'La ambulancia llega a las doce y diez. La señora se va con ella y le deja las llaves del carro para que lo guarde.' },
    ],
    acciones: [{ tipo: 'se-va', quien: 'mujer' }],
    ir: 'blanco-llega',
  },
  'pareja-hospital': {
    id: 'pareja-hospital',
    lineas: [
      { quien: 'mujer', texto: 'Gracias. Gracias.' },
      { quien: 'narrador', texto: 'Sale corriendo. El carro arranca chillando llantas y se pierde en la curva.' },
    ],
    acciones: [{ tipo: 'se-va', quien: 'mujer' }, { tipo: 'se-va', quien: 'carro-viejo' }],
    ir: 'blanco-llega',
  },
  'pareja-nada': {
    id: 'pareja-nada',
    lineas: [{ quien: 'narrador', texto: 'La señora la mira un segundo, aprieta la cobija y se va sin decir nada.' }],
    acciones: [{ tipo: 'se-va', quien: 'mujer' }, { tipo: 'se-va', quien: 'carro-viejo' }],
    ir: 'blanco-llega',
  },

  // ── 12:40 a. m. El carro blanco ─────────────────────────────
  'blanco-llega': {
    id: 'blanco-llega',
    efecto: a(0, 40),
    acciones: [{ tipo: 'mover', quien: 'carro-viejo' }, { tipo: 'llega', quien: 'carro-blanco' }, { tipo: 'parpadeo' }],
    lineas: [
      { quien: 'daniela', texto: 'Blanco. Sin placas.' },
      { quien: 'daniela', texto: 'Respire. Es solo decir que se acabó.' },
    ],
    tarea: { objeto: 'carro-blanco', texto: 'Ir hasta el carro blanco' },
    ir: 'blanco',
  },
  blanco: {
    id: 'blanco',
    lineas: [
      { quien: 'narrador', texto: 'El vidrio baja hasta la mitad. Adentro huele a tierra mojada. En el asiento de atrás hay una cobija tapando algo.' },
      { quien: 'blanco', texto: 'Lo de siempre, mija. Full.' },
    ],
    opciones: [
      { texto: 'Se acabó la gasolina, señor.', ir: 'blanco-niega' },
      { texto: 'Sí, señor. Ya le tanqueo.', ir: 'blanco-vende', efecto: rompe('vendio_blanco') },
      { texto: '¿Usted cómo sabe que soy hija de alguien?', ir: 'blanco-pregunta' },
    ],
  },
  'blanco-pregunta': {
    id: 'blanco-pregunta',
    lineas: [{ quien: 'blanco', texto: 'Hernán nunca me quiere vender. Pensé que con usted iba a ser distinto. ¿Dónde está Hernán?' }],
    opciones: [
      { texto: 'Se acabó la gasolina, señor.', ir: 'blanco-niega' },
      { texto: 'Ya le tanqueo.', ir: 'blanco-vende', efecto: rompe('vendio_blanco') },
    ],
  },
  'blanco-niega': {
    id: 'blanco-niega',
    acciones: [{ tipo: 'se-va', quien: 'carro-blanco' }],
    lineas: [
      { quien: 'blanco', texto: '...Se acabó. Igualita al papá.' },
      { quien: 'daniela', texto: 'Se fue sin prender las luces.' },
      { quien: 'cuaderno', texto: 'En el 2009 le vendí. Al otro día sacaron del río a una niña de uniforme, a diez kilómetros de aquí.' },
      { quien: 'cuaderno', texto: 'De aquí al pueblo más cercano hay sesenta kilómetros. Sin gasolina no llega a ningún lado. Por eso en La 80, para él, no hay.' },
    ],
    ir: 'reja',
  },
  'blanco-vende': {
    id: 'blanco-vende',
    acciones: [{ tipo: 'se-va', quien: 'carro-blanco' }],
    lineas: [
      { quien: 'blanco', texto: 'Gracias, mija. Esta noche me va a rendir.' },
      { quien: 'narrador', texto: 'Deja un billete húmedo, con barro en las esquinas. Cuando el carro arranca, la cobija de atrás se mueve.' },
      { quien: 'daniela', texto: '¿Eso... se movió?' },
    ],
    ir: 'reja',
  },

  // ── 1:00 a. m. La reja ──────────────────────────────────────
  reja: {
    id: 'reja',
    efecto: a(0, 58),
    lineas: [{ quien: 'daniela', texto: 'Ya casi es la una. Adentro y reja abajo.' }],
    tarea: { objeto: 'reja', texto: 'Entrar a la tienda y bajar la reja (mírela y use E)' },
    ir: 'reja-cerrada',
  },
  'reja-cerrada': {
    id: 'reja-cerrada',
    efecto: a(1, 0),
    acciones: [{ tipo: 'reja', cerrada: true }],
    lineas: [
      { quien: 'daniela', texto: 'Listo. Desde aquí no entra nadie.' },
      { quien: 'cuaderno', texto: 'La regla de la reja la aprendí la noche que Dani tenía seis años y estaba con fiebre. No pude ir a la casa porque afuera había alguien esperando que yo abriera.' },
    ],
    ir: 'nina-llega',
  },

  // ── 2:00 a. m. La niña ──────────────────────────────────────
  'nina-llega': {
    id: 'nina-llega',
    efecto: a(2, 0),
    acciones: [{ tipo: 'llega', quien: 'nina' }, { tipo: 'sonido', nombre: 'golpes' }],
    lineas: [
      { quien: 'nina', texto: 'Señora... tengo sed.' },
      { quien: 'daniela', texto: '¿Una niña? ¿A esta hora?' },
    ],
    tarea: { objeto: 'nina', texto: 'Acercarse a la reja y mirar a la niña' },
    ir: 'nina',
  },
  nina: {
    id: 'nina',
    lineas: [
      { quien: 'narrador', texto: 'Descalza, con uniforme de colegio. El pelo le chorrea agua, aunque no ha llovido en toda la noche.' },
      { quien: 'nina', texto: 'Me bajé del carro blanco. Me dejó en el río. ¿Me abre? Tengo mucha sed.' },
      { quien: 'nina', texto: 'Él ya tiene gasolina otra vez.', si: v('vendio_blanco') },
    ],
    opciones: [
      { texto: 'Ya te abro, mi amor.', ir: 'nina-abre', efecto: todo(rompe('reja_nina'), marcar('reja_abierta')) },
      { texto: 'Espera, te paso agua por la reja.', ir: 'nina-agua-buscar', efecto: humano('agua_nina') },
      { texto: 'No te muevas de ahí. Voy a llamar a la policía.', ir: 'nina-policia' },
      { texto: 'Quedarse callada.', ir: 'nina-silencio' },
    ],
  },
  'nina-agua-buscar': {
    id: 'nina-agua-buscar',
    lineas: [{ quien: 'daniela', texto: 'No te muevas. Ya te traigo.' }],
    tarea: { objeto: 'nevera', texto: 'Sacar una botella de agua de la nevera' },
    ir: 'nina-agua-dar',
  },
  'nina-agua-dar': {
    id: 'nina-agua-dar',
    lineas: [{ quien: 'daniela', texto: 'Está helada. Bueno, mejor.' }],
    tarea: { objeto: 'nina', texto: 'Pasarle el agua a la niña entre las varillas de la reja' },
    ir: 'nina-agua',
  },
  'nina-agua': {
    id: 'nina-agua',
    acciones: [{ tipo: 'se-va', quien: 'nina' }],
    lineas: [
      { quien: 'narrador', texto: 'La niña recibe la botella con las dos manos. Tiene los dedos más fríos que el agua.' },
      { quien: 'nina', texto: 'Gracias. Su papá también me deja agua en la reja, todas las noches.' },
      { quien: 'nina', texto: 'Cuidado con el señor de la linterna. Ese no es policía.' },
    ],
    ir: 'agente-llega',
  },
  'nina-abre': {
    id: 'nina-abre',
    lineas: [{ quien: 'daniela', texto: 'Ya te abro. Ven, entra.' }],
    tarea: { objeto: 'reja', texto: 'Subir la reja' },
    ir: 'nina-abre-2',
  },
  'nina-abre-2': {
    id: 'nina-abre-2',
    acciones: [{ tipo: 'reja', cerrada: false }, { tipo: 'se-va', quien: 'nina' }, { tipo: 'screamer' }],
    lineas: [],
    ir: 'final-km80',
  },
  'nina-policia': {
    id: 'nina-policia',
    acciones: [{ tipo: 'se-va', quien: 'nina' }],
    lineas: [
      { quien: 'nina', texto: 'La policía nunca me buscó.' },
      { quien: 'daniela', texto: '¿Niña?' },
    ],
    ir: 'agente-llega',
  },
  'nina-silencio': {
    id: 'nina-silencio',
    acciones: [{ tipo: 'se-va', quien: 'nina' }],
    lineas: [{ quien: 'nina', texto: 'Usted no es como su papá.' }],
    ir: 'agente-llega',
  },

  // ── 2:40 a. m. El agente ────────────────────────────────────
  'agente-llega': {
    id: 'agente-llega',
    efecto: a(2, 40),
    acciones: [{ tipo: 'llega', quien: 'agente' }],
    lineas: [
      { quien: 'daniela', texto: 'Una linterna. ¿Policía? No veo patrulla.' },
      { quien: 'agente', texto: 'Control de carreteras. Buenas noches. Abra, que tengo que revisar el establecimiento.' },
    ],
    tarea: { objeto: 'agente', texto: 'Hablar con el agente por la ventanilla, a la derecha de la reja' },
    ir: 'agente',
  },
  agente: {
    id: 'agente',
    lineas: [{ quien: 'agente', texto: 'Estamos buscando un carro blanco sin placas. ¿Lo ha visto?' }],
    opciones: [
      { texto: 'Sí, pasó a las doce y cuarenta.', ir: 'agente-insiste' },
      { texto: 'No he visto nada.', ir: 'agente-insiste' },
    ],
  },
  'agente-insiste': {
    id: 'agente-insiste',
    lineas: [
      { quien: 'agente', texto: 'Abra la reja, Daniela. Es rápido.' },
      { quien: 'daniela', texto: '¿Cómo sabe mi nombre?' },
      { quien: 'agente', texto: 'Hernán habla mucho de usted. Bueno. Hablaba.' },
    ],
    opciones: [
      { texto: 'Abrir la reja.', ir: 'agente-abre', efecto: todo(rompe('reja_agente'), marcar('reja_abierta')) },
      { texto: 'Muéstreme el carné por la ventanilla primero.', ir: 'agente-carne' },
      { texto: 'No abro hasta que amanezca.', ir: 'agente-no' },
    ],
  },
  'agente-carne': {
    id: 'agente-carne',
    acciones: [{ tipo: 'se-va', quien: 'agente' }, { tipo: 'carro-lejos', ver: true }],
    lineas: [
      { quien: 'agente', texto: '...Usted aprendió rápido.' },
      { quien: 'narrador', texto: 'Se aleja hacia la curva. Allá, con las luces apagadas, lo espera un carro blanco.' },
      { quien: 'daniela', texto: 'Era él. Era él todo el tiempo.' },
    ],
    ir: 'telefono',
  },
  'agente-no': {
    id: 'agente-no',
    acciones: [{ tipo: 'se-va', quien: 'agente' }, { tipo: 'carro-lejos', ver: true }],
    lineas: [
      { quien: 'agente', texto: 'Como quiera. La noche es larga.' },
      { quien: 'narrador', texto: 'Se va hacia la curva. Allá lo espera un carro blanco con las luces apagadas.' },
    ],
    ir: 'telefono',
  },
  'agente-abre': {
    id: 'agente-abre',
    lineas: [{ quien: 'agente', texto: 'Así me gusta. Rapidito.' }],
    tarea: { objeto: 'reja', texto: 'Subir la reja' },
    ir: 'agente-abre-2',
  },
  'agente-abre-2': {
    id: 'agente-abre-2',
    acciones: [{ tipo: 'reja', cerrada: false }, { tipo: 'se-va', quien: 'agente' }, { tipo: 'screamer' }],
    lineas: [],
    ir: 'final-km80',
  },

  // ── 3:10 a. m. El teléfono ──────────────────────────────────
  telefono: {
    id: 'telefono',
    efecto: a(3, 10),
    acciones: [{ tipo: 'telefono', suena: true }],
    lineas: [
      { quien: 'daniela', texto: 'Las tres y diez.' },
      { quien: 'cuaderno', texto: 'Si el teléfono suena a las 3:10, no conteste.' },
    ],
    opciones: [
      { texto: 'Contestar.', ir: 'tel-contesta', efecto: rompe('contesto') },
      { texto: 'Dejarlo sonar.', ir: 'tel-suena' },
    ],
  },
  'tel-suena': {
    id: 'tel-suena',
    acciones: [{ tipo: 'telefono', suena: false }],
    lineas: [
      { quien: 'daniela', texto: 'Once timbres. Mi papá siempre dejaba sonar once veces antes de colgar.' },
      { quien: 'cuaderno', texto: 'Una vez contesté. Era la voz de la mamá de Dani, que en paz descanse. No vuelvo a contestar a esa hora.' },
    ],
    ir: 'apagon',
  },
  'tel-contesta': {
    id: 'tel-contesta',
    acciones: [{ tipo: 'telefono', suena: false }],
    lineas: [
      { quien: 'papa', texto: 'Mija... ábrame. Me dieron de alta. Estoy afuera, en la reja.' },
      { quien: 'daniela', texto: '¿Papá?' },
      { quien: 'papa', texto: 'Ábrame, Dani. Hace mucho frío.' },
    ],
    opciones: [
      { texto: 'Colgar.', ir: 'tel-cuelga' },
      { texto: 'Ir a abrir la reja.', ir: 'tel-abre', efecto: todo(rompe('reja_papa'), marcar('reja_abierta')) },
    ],
  },
  'tel-cuelga': {
    id: 'tel-cuelga',
    lineas: [{ quien: 'daniela', texto: 'Mi papá está en el hospital. Mi papá está en el hospital.' }],
    ir: 'apagon',
  },
  'tel-abre': {
    id: 'tel-abre',
    lineas: [{ quien: 'daniela', texto: 'Ya voy, papá. Ya voy.' }],
    tarea: { objeto: 'reja', texto: 'Subir la reja' },
    ir: 'tel-abre-2',
  },
  'tel-abre-2': {
    id: 'tel-abre-2',
    acciones: [{ tipo: 'reja', cerrada: false }, { tipo: 'screamer' }],
    lineas: [],
    ir: 'final-km80',
  },

  // ── 3:30 a. m. Se va la luz ─────────────────────────────────
  apagon: {
    id: 'apagon',
    efecto: a(3, 30),
    acciones: [{ tipo: 'carro-lejos', ver: false }, { tipo: 'apagon' }],
    lineas: [
      { quien: 'daniela', texto: 'No, no, no. La luz no.' },
      { quien: 'cuaderno', texto: 'Si se va la luz, prenda la planta. No se quede a oscuras.' },
    ],
    ir: 'apagon-decide',
  },
  'apagon-decide': {
    id: 'apagon-decide',
    lineas: [{ quien: 'daniela', texto: 'La linterna del celular. La bodega. La planta. Despacio, Dani.' }],
    opciones: [
      { texto: 'Ir a la bodega a prender la planta.', ir: 'planta-tarea' },
      { texto: 'Salir corriendo hacia la carretera.', ir: 'final-huye', efecto: marcar('huyo') },
    ],
  },
  'planta-tarea': {
    id: 'planta-tarea',
    lineas: [],
    tarea: { objeto: 'planta', texto: 'Prender la planta eléctrica: está en la bodega, al fondo a la derecha' },
    ir: 'planta',
  },
  planta: {
    id: 'planta',
    acciones: [{ tipo: 'luz', on: true }, { tipo: 'susto', cual: 'ventana' }],
    lineas: [
      { quien: 'daniela', texto: '¿Quién cortó la luz? Los cables de afuera... alguien los cortó.' },
      { quien: 'cuaderno', texto: 'Cuando él no puede entrar, corta la luz para que uno salga. No salga.' },
    ],
    ir: 'hospital-llama',
  },

  // ── 4:40 a. m. Otra llamada ─────────────────────────────────
  'hospital-llama': {
    id: 'hospital-llama',
    efecto: a(4, 40),
    acciones: [{ tipo: 'telefono', suena: true }],
    lineas: [{ quien: 'daniela', texto: 'Otra vez el teléfono. Son las 4:40. Esta no es la hora del cuaderno.' }],
    opciones: [
      { texto: 'Contestar.', ir: 'hospital' },
      { texto: 'Dejarlo sonar.', ir: 'hospital-no' },
    ],
  },
  hospital: {
    id: 'hospital',
    acciones: [{ tipo: 'telefono', suena: false }],
    lineas: [
      { quien: 'enfermera', texto: '¿Daniela Cárdenas? Le hablo del hospital de San Vicente.' },
      { quien: 'enfermera', texto: 'Su papá se despertó hace un rato. Lo primero que preguntó fue si usted había cerrado la reja.' },
      { quien: 'daniela', texto: 'Dígale que sí. Que todo está bien.' },
    ],
    ir: 'amanecer',
  },
  'hospital-no': {
    id: 'hospital-no',
    acciones: [{ tipo: 'telefono', suena: false }],
    lineas: [{ quien: 'daniela', texto: 'No. Ya no le contesto a nadie.' }],
    ir: 'amanecer',
  },

  // ── 5:30 a. m. Amanece ──────────────────────────────────────
  amanecer: {
    id: 'amanecer',
    efecto: a(5, 30),
    acciones: [{ tipo: 'amanecer' }, { tipo: 'llega', quien: 'wilson' }],
    lineas: [
      { quien: 'daniela', texto: 'Está aclarando. Está aclarando.' },
      { quien: 'wilson', texto: '¡Dani! ¡Ábrame, que ya amaneció!' },
    ],
    tarea: { objeto: 'reja', texto: 'Subir la reja para Wilson (mírela y use E)' },
    ir: (e) => (num(e, 'reglas_rotas') === 0 && num(e, 'humanidad') >= 2 ? 'final-amanece' : 'final-relevo'),
  },

  // ── Finales ─────────────────────────────────────────────────
  'final-amanece': {
    id: 'final-amanece',
    efecto: marcar('final_amanece'),
    acciones: [{ tipo: 'reja', cerrada: false }],
    lineas: [
      { quien: 'wilson', texto: '¿Y? ¿Cómo le fue?' },
      { quien: 'daniela', texto: 'Bien, Wilson. Una noche normal.' },
      { quien: 'wilson', texto: '¿Normal? ...Usted es igualita a su papá.' },
      { quien: 'narrador', texto: 'Antes de entregar la caja, Daniela abre el cuaderno en la última página. Está escrita con la letra torcida de su papá.' },
      { quien: 'cuaderno', texto: 'Mija: si está leyendo esto es porque me tocó faltar. Nunca la dejé venir de noche porque esta bomba se queda con uno, y yo no quería que se quedara con usted.' },
      { quien: 'cuaderno', texto: 'Pero si llegó hasta aquí sin abrirle la reja a nadie y sin dejar solo al que la necesitaba, es más berraca que yo. Ya puede cerrar el cuaderno. Ya amaneció.' },
      { quien: 'narrador', texto: 'A las siete, en el radio, dicen que la policía encontró un carro blanco sin gasolina, botado en la vía. Adentro había una cobija y un cuchillo.' },
    ],
    ir: 'fin',
  },
  'final-relevo': {
    id: 'final-relevo',
    efecto: marcar('final_relevo'),
    acciones: [{ tipo: 'reja', cerrada: false }],
    lineas: [
      { quien: 'wilson', texto: '¿Y? ¿Cómo le fue?' },
      { quien: 'daniela', texto: 'Larga, Wilson. Muy larga.' },
      { quien: 'narrador', texto: 'Daniela abre el cuaderno. Al final hay una página en blanco. Saca un esfero y escribe, con su propia letra, lo que aprendió esta noche.' },
      { quien: 'narrador', texto: 'A las siete, en el radio, dicen que una muchacha que pedía aventón en la vía no llegó a su casa.', si: v('vendio_blanco') },
      { quien: 'cuaderno', texto: 'Al carro blanco, nada. Ni aunque diga el nombre de uno.', si: v('vendio_blanco') },
      { quien: 'cuaderno', texto: 'A las 3:10 la voz es la de alguien que uno quiere. Por eso no se contesta.', si: v('contesto') },
      { quien: 'cuaderno', texto: 'La gente de la vía viene cansada. No la deje sola.', si: (e) => num(e, 'humanidad') < 2 },
      { quien: 'narrador', texto: 'Cierra el cuaderno y lo guarda en el cajón. Esta noche vuelve. Ahora el turno es suyo.' },
    ],
    ir: 'fin',
  },
  'final-km80': {
    id: 'final-km80',
    efecto: marcar('final_km80'),
    lineas: [
      { quien: 'blanco', texto: 'Hernán nunca me abría. Usted sí.' },
      { quien: 'narrador', texto: 'A las 5:30 Wilson encuentra la reja arriba, la luz prendida y el cuaderno abierto en el mostrador.' },
      { quien: 'narrador', texto: 'En la última página hay una regla nueva, escrita con una letra que no es la de Hernán: «No le abra a la hija».' },
    ],
    ir: 'fin',
  },
  'final-huye': {
    id: 'final-huye',
    efecto: marcar('final_huye'),
    acciones: [{ tipo: 'huir' }],
    lineas: [
      { quien: 'narrador', texto: 'Daniela corre por la carretera con la linterna del celular. Detrás, La 80 se queda a oscuras.' },
      { quien: 'narrador', texto: 'No para hasta el pueblo. No voltea ni una vez.' },
      { quien: 'narrador', texto: 'A las 5:30 Wilson encuentra la bomba cerrada, la planta apagada y el cuaderno tirado en la vía. Nadie sabe qué pasó esa noche, y Daniela nunca lo cuenta.' },
    ],
    ir: 'fin',
  },
  fin: { id: 'fin', lineas: [], acciones: [{ tipo: 'fin' }] },
};
