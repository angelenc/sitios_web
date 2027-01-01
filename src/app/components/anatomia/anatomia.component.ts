import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { reducirMovimiento } from '../../utils/movimiento';
import { crearEscena } from './escena';
import { Escena, Estado, LUGARES, Parte, TELAS } from './escena.tipos';

/** Nombre de cada figura, en el orden de LUGARES. */
const FIGURAS = ['La prenda', 'Las piezas', 'El cuello', 'La tela', 'Cuatro telas', 'El bordado', 'Lista para usarse'];

interface Etiqueta {
  capitulo: (typeof LUGARES)[number];
  parte: Parte;
  texto: string;
  /** Posición de reposo de la palabra, en % del marco. */
  x: number;
  y: number;
}

const etiqueta = (capitulo: Etiqueta['capitulo'], parte: Parte, texto: string, x: number, y: number): Etiqueta => ({ capitulo, parte, texto, x, y });

/** Para mover una etiqueta basta cambiar aquí su x, y. */
const ETIQUETAS: readonly Etiqueta[] = [
  etiqueta('piezas', 'cuello', 'Cuello', 14, 6),
  etiqueta('piezas', 'frente', 'Frente', 12, 30),
  etiqueta('piezas', 'mangas', 'Mangas', 88, 26),
  etiqueta('piezas', 'espalda', 'Espalda', 16, 92),
  etiqueta('cuello', 'cuello', 'Cuello acanalado', 18, 82),
  etiqueta('cuello', 'cinta', 'Cinta interior', 80, 16),
  etiqueta('tejido', 'urdimbre', 'Urdimbre', 18, 16),
  etiqueta('tejido', 'trama', 'Trama', 80, 14),
  etiqueta('bordado', 'puntadas', 'Puntadas', 18, 16),
  etiqueta('bordado', 'base', 'Tela base', 80, 80),
  etiqueta('completa', 'puntadas', 'Tu bordado', 84, 16),
];

/** Vistas de la vuelta, en orden de giro: la i está a i cuartos de vuelta. */
const VISTAS = [
  { corto: 'Frente', largo: 'Frente' },
  { corto: 'Manga der.', largo: 'Manga derecha' },
  { corto: 'Reverso', largo: 'Reverso' },
  { corto: 'Manga izq.', largo: 'Manga izquierda' },
] as const;
const CUARTO = Math.PI / 2;

const limitar = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
/** Meseta en los extremos: el lugar se queda quieto mientras se lee. */
const suave = (t: number) => {
  const u = limitar((t - 0.18) / 0.64);
  return u * u * (3 - 2 * u);
};

@Component({
  selector: 'app-anatomia',
  imports: [RouterLink],
  templateUrl: './anatomia.component.html',
  styleUrl: './anatomia.component.scss',
})
export class AnatomiaComponent {
  protected readonly figuras = FIGURAS;
  protected readonly etiquetas = ETIQUETAS;
  protected readonly telas = [
    { nombre: 'Sarga', texto: 'Cruce en diagonal, firme y con caída. La tela de esta prenda.' },
    { nombre: 'Oxford', texto: 'Tejido cruzado, con cuerpo. La tela de las camisas.' },
    { nombre: 'Piqué', texto: 'Punto con relieve de celdillas. El clásico de la playera polo.' },
    { nombre: 'Dry fit', texto: 'Punto liso y ligero que deja salir la humedad y seca rápido.' },
  ];
  /** Los botones de vista en el orden en que se leen. */
  protected readonly botonesVista = [0, 2, 3, 1].map((i) => ({ i, ...VISTAS[i] }));
  protected readonly nombresVista = VISTAS.map((v) => v.largo);
  /** Cuarto de vuelta que se está viendo, índice de VISTAS. */
  protected readonly vista = signal(0);

  protected readonly capitulo = signal(0);
  protected readonly tela = signal(0);
  protected readonly listo = signal(false);
  protected readonly porcentaje = signal(35);
  protected readonly sosteniendo = signal(false);
  protected readonly usado = signal(false);
  /** true cuando ya se tocó la tela: la pista sobra. */
  protected readonly tocada = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private escena: Escena | null = null;
  private quieta = false;
  private enPantalla = false;
  private destruido = false;

  private cuadroPendiente = 0;
  private antes = 0;
  private lugar = 0;
  private abrir = 0;
  private acercar = 0;
  private bordado = 0.35;
  /** Lo cosido por la persona; en «completa» se muestra entero sin perderlo. */
  private propio = 0.35;
  /** Avance del capítulo del bordado en el cuadro anterior: lo que se baja, se cose. */
  private bajado = 0;
  private aguja = 0;
  private vuelta = 0;
  private giro = 0;
  private inclinacion = 0;
  private zoom = 1;
  private impulso = 0;
  private resaltada: Parte | null = null;
  private toque: readonly [number, number] | null = null;
  private arrastre: { id: number; x: number; y: number; t: number } | null = null;

  private relojParte = 0;
  private parteEnEspera: Parte | null = null;
  private relojSalida = 0;
  private relojNota = 0;

  private medidas: { cx: number; cy: number; w: number; h: number }[] = [];
  private marco!: HTMLElement;

  constructor() {
    const alDestruir = inject(DestroyRef);
    afterNextRender(() => this.arrancar(alDestruir));
  }

  private arrancar(alDestruir: DestroyRef): void {
    this.quieta = reducirMovimiento();
    this.marco = this.uno('.marco');
    const lienzo = this.uno<HTMLCanvasElement>('canvas');
    const control = new AbortController();
    const signal = control.signal;

    const pedir = () => {
      if (this.enPantalla) this.pedirCuadro();
    };
    const alDesplazar = () => {
      clearTimeout(this.relojParte);
      this.parteEnEspera = null;
      this.cerrarNotas();
      pedir();
    };
    addEventListener('scroll', alDesplazar, { passive: true, signal });
    addEventListener('resize', pedir, { passive: true, signal });
    this.marco.addEventListener('wheel', (e) => this.rueda(e), { passive: false, signal });
    lienzo.addEventListener(
      'webglcontextlost',
      () => {
        console.warn('Anatomía: se perdió el contexto WebGL');
        this.escena?.destruir();
        this.escena = null;
        this.listo.set(false);
      },
      { signal },
    );

    const visible = new IntersectionObserver(([e]) => {
      this.enPantalla = e.isIntersecting;
      this.escena?.activar(this.enPantalla);
      this.pedirCuadro(); // también al salir: así se oculta el índice
    });
    visible.observe(this.host);

    const tamano = new ResizeObserver(() => {
      this.escena?.medir(this.marco.clientWidth, this.marco.clientHeight);
      this.medirEtiquetas();
    });
    tamano.observe(this.marco);
    tamano.observe(this.uno('.pastilla'));
    tamano.observe(this.uno('.rotulos')); // avisa cuando dejan de estar ocultos: antes miden 0
    void document.fonts.ready.then(() => this.destruido || this.medirEtiquetas());

    alDestruir.onDestroy(() => {
      this.destruido = true;
      control.abort();
      visible.disconnect();
      tamano.disconnect();
      cancelAnimationFrame(this.cuadroPendiente);
      [this.relojParte, this.relojSalida, this.relojNota].forEach(clearTimeout);
      this.escena?.destruir();
    });

    crearEscena(lienzo, this.quieta, () => this.colocarEtiquetas()).then(
      (escena) => {
        if (this.destruido) return escena.destruir();
        this.escena = escena;
        escena.medir(this.marco.clientWidth, this.marco.clientHeight);
        escena.activar(this.enPantalla);
        this.listo.set(true);
        this.pedirCuadro();
      },
      (error) => console.warn('Anatomía: sin escena 3D, se queda la foto.', error),
    );
  }

  private uno<T extends Element = HTMLElement>(selector: string): T {
    return this.host.querySelector(selector) as unknown as T;
  }

  private todos(selector: string): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>(selector));
  }

  // ---------- Scroll y cuadro ----------

  private pedirCuadro(): void {
    if (!this.cuadroPendiente) this.cuadroPendiente = requestAnimationFrame((t) => this.cuadro(t));
  }

  private cuadro(ahora: number): void {
    this.cuadroPendiente = 0;
    const dt = this.antes ? Math.min((ahora - this.antes) / 1000, 0.1) : 1 / 60;
    const k = this.quieta ? 1 : 1 - Math.exp(-dt * 9);

    const H = innerHeight;
    const movil = matchMedia('(max-width: 899.98px)').matches;
    const m = H * (movil ? 0.76 : 0.5);
    // En celular el texto asoma bajo la figura: el paso entre capítulos es más corto
    const tramo = H * (movil ? 0.5 : 1);
    const rects = this.todos('.capitulo').map((c) => c.getBoundingClientRect());
    let actual = 0;
    let lugar = 0;
    rects.forEach((r, i) => {
      if (r.top > m) return;
      actual = i;
    });
    for (let i = 1; i < rects.length; i++) {
      const t = limitar((m - rects[i].top) / tramo + 0.5);
      if (t > 0) lugar = i - 1 + suave(t);
    }
    this.lugar = lugar;
    this.uno('.indice').classList.toggle('a-la-vista', rects[0].top < H * 0.5 && rects[rects.length - 1].bottom > H * 0.5);
    if (actual !== this.capitulo()) this.cambiarCapitulo(actual);

    const piezas = rects[LUGARES.indexOf('piezas')];
    const tejido = rects[LUGARES.indexOf('tejido')];
    const abrirMeta = movil ? limitar((0.62 * H - piezas.top) / (0.3 * H)) : limitar((0.5 * H - piezas.top) / (0.95 * H));
    const acercarMeta = movil ? limitar((0.62 * H - tejido.top) / (0.35 * H)) : limitar((0.5 * H - tejido.top) / (tejido.height - 0.5 * H));

    let sigue = false;
    const perseguir = (valor: number, meta: number) => {
      const nuevo = valor + (meta - valor) * k;
      if (Math.abs(meta - nuevo) < 0.001) return meta;
      sigue = true;
      return nuevo;
    };
    this.abrir = perseguir(this.abrir, abrirMeta);
    this.vuelta = perseguir(this.vuelta, this.vueltaMeta(rects[0], actual, movil, H));
    this.acercar = perseguir(this.acercar, acercarMeta);

    // Bordar: la aguja arranca y frena con suavidad
    const velocidad = this.sosteniendo() ? 0.22 : 0;
    this.aguja += (velocidad - this.aguja) * (this.quieta ? 1 : 1 - Math.exp(-dt * 10));
    if (this.aguja < 0.002) this.aguja = 0;
    if (this.aguja || velocidad) {
      this.propio = Math.min(1, this.propio + this.aguja * dt);
      this.porcentaje.set(Math.floor(this.propio * 100));
      sigue = true;
    }
    const costura = LUGARES[actual] === 'bordado' && !this.quieta ? limitar((this.avance(rects[actual], movil, H) - 0.08) / 0.92) : 0; // al llegar aún no cose
    if (costura > this.bajado && !this.sosteniendo()) {
      this.propio = Math.min(1, this.propio + 0.65 * (costura - this.bajado));
      this.porcentaje.set(Math.floor(this.propio * 100 + 0.001));
    }
    this.bajado = costura;
    const meta = LUGARES[actual] === 'completa' ? 1 : this.propio;
    this.bordado = this.aguja ? meta : perseguir(this.bordado, meta);

    if (this.impulso) {
      this.giro += this.impulso * dt;
      this.impulso *= Math.exp(-dt * 4);
      if (Math.abs(this.impulso) < 0.05) this.impulso = 0;
      else sigue = true;
    }

    this.vista.set(((Math.round((this.vuelta + this.giro) / CUARTO) % 4) + 4) % 4);
    this.escribir();
    this.antes = sigue ? ahora : 0;
    if (sigue && this.enPantalla) this.pedirCuadro();
  }

  /** Cuánto se ha recorrido un capítulo alto, de 0 a 1. Termina con un 8 % de margen, antes de que asome el siguiente. */
  private avance(capitulo: DOMRect, movil: boolean, H: number): number {
    const figura = this.uno('.figura');
    // en celular empieza con el texto justo bajo la figura
    const inicio = parseFloat(getComputedStyle(figura).top) + (movil ? figura.offsetHeight : 0);
    return limitar((inicio - capitulo.top) / (0.92 * Math.max(1, inicio - H + capitulo.height)));
  }

  /** Una vuelta completa al recorrer el primer capítulo, quieta un momento en cada vista. */
  private vueltaMeta(capitulo: DOMRect, actual: number, movil: boolean, H: number): number {
    if (this.quieta) return actual ? 4 * CUARTO : 0;
    const t = 4 * this.avance(capitulo, movil, H);
    const i = Math.min(3, Math.floor(t));
    return (i + suave(t - i)) * CUARTO;
  }

  protected verVista(i: number): void {
    // por el camino corto desde lo que se ve ahora
    const falta = i * CUARTO - this.vuelta - this.giro;
    this.giro += Math.atan2(Math.sin(falta), Math.cos(falta));
    this.inclinacion = 0;
    this.tocado();
  }

  private escribir(): void {
    if (!this.escena) return;
    Object.assign(this.escena.estado, {
      lugar: this.lugar,
      abrir: this.abrir,
      acercar: this.acercar,
      tela: this.tela(),
      bordado: this.bordado,
      vuelta: this.vuelta,
      giro: this.giro,
      inclinacion: this.inclinacion,
      // en celular la prenda se achica en la vuelta para que los botones no le tapen el dobladillo
      zoom: this.zoom * (this.capitulo() === 0 && this.marco.clientWidth < 520 ? 0.8 : 1),
      toque: this.toque,
      resaltar: this.resaltada,
      sujeta: !!this.arrastre,
    } satisfies Estado);
    this.escena.despertar();
  }

  private cambiarCapitulo(i: number): void {
    this.capitulo.set(i);
    this.giro = this.inclinacion = this.impulso = 0;
    this.zoom = 1;
    this.sosteniendo.set(false);
    this.aguja = 0;
    if (LUGARES[i] !== 'telas') this.tela.set(0);
    this.resaltar(null);
  }

  // ---------- Etiquetas ----------

  private medirEtiquetas(): void {
    const ancho = this.marco.clientWidth;
    const alto = this.marco.clientHeight;
    const pastilla = this.uno('.pastilla');
    // Las palabras no tapan los controles
    const suelo = pastilla.offsetHeight ? pastilla.offsetTop : alto;
    const palabras = this.todos('.nombre-pieza');
    const tamanos = palabras.map((p) => [p.offsetWidth, p.offsetHeight]);
    this.medidas = tamanos.map(([w, h], i) => ({
      w,
      h,
      cx: limitar((ETIQUETAS[i].x / 100) * ancho, w / 2 + 8, ancho - w / 2 - 8),
      cy: limitar((ETIQUETAS[i].y / 100) * alto, h / 2 + 8, suelo - h / 2 - 8),
    }));
    this.medidas.forEach(({ cx, cy, w, h }, i) => (palabras[i].style.transform = `translate(${cx - w / 2}px, ${cy - h / 2}px)`));
    this.colocarEtiquetas();
  }

  private colocarEtiquetas(): void {
    const escena = this.escena;
    if (!escena || !this.medidas.length) return;
    const actual = LUGARES[this.capitulo()];
    const d = Math.abs(this.lugar - this.capitulo());
    const desvio = Math.max(Math.abs(Math.atan2(Math.sin(this.giro), Math.cos(this.giro))), Math.abs(this.inclinacion));
    const porGiro = limitar(1.6 - 2 * desvio);
    const sola = ETIQUETAS.some((e) => e.capitulo === actual && e.parte === this.resaltada);
    const palabras = this.todos('.nombre-pieza');
    const guias = this.todos('.guia');
    const ancho = this.marco.clientWidth;
    const alto = this.marco.clientHeight;

    ETIQUETAS.forEach((e, i) => {
      let opacidad = 0;
      let p: readonly [number, number] | null = null;
      if (e.capitulo === actual && (!sola || e.parte === this.resaltada)) {
        opacidad = limitar(1 - 9 * d) * porGiro;
        if (actual === 'piezas') opacidad *= limitar((this.abrir - 0.86) / 0.12);
        if (actual === 'tejido' && this.acercar <= 0.7) opacidad = 0;
        if (opacidad) p = escena.punto(e.parte);
        if (!p || p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) opacidad = 0;
      }
      palabras[i].style.opacity = guias[i].style.opacity = String(opacidad);
      if (!opacidad || !p) return;
      const { cx, cy, w, h } = this.medidas[i];
      const x = p[0] * ancho;
      const y = p[1] * alto;
      const [linea, punto] = guias[i].children;
      linea.setAttribute('x1', String(limitar(x, cx - w / 2, cx + w / 2)));
      linea.setAttribute('y1', String(limitar(y, cy - h / 2, cy + h / 2)));
      linea.setAttribute('x2', String(x));
      linea.setAttribute('y2', String(y));
      punto.setAttribute('cx', String(x));
      punto.setAttribute('cy', String(y));
    });
  }

  // ---------- Palabras que señalan y notas ----------

  private resaltar(parte: Parte | null): void {
    clearTimeout(this.relojParte);
    clearTimeout(this.relojSalida);
    this.parteEnEspera = null;
    this.resaltada = parte;
    this.todos('[data-parte]').forEach((b) => b.classList.toggle('encendida', b.dataset['parte'] === parte));
    this.escribir();
  }

  private boton(e: Event, selector: string): HTMLButtonElement | null {
    return (e.target as Element).closest<HTMLButtonElement>(selector);
  }

  /** Se usa pointermove y no pointerenter: así una palabra que pasa bajo un ratón quieto al desplazar no cuenta. */
  protected mover(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return;
    const parte = this.boton(e, '[data-parte]')?.dataset['parte'] as Parte | undefined;
    if (parte) {
      clearTimeout(this.relojSalida);
      if (parte !== this.resaltada && parte !== this.parteEnEspera) {
        clearTimeout(this.relojParte);
        this.parteEnEspera = parte;
        this.relojParte = window.setTimeout(() => this.resaltar(parte), 50);
      }
    }
    const nota = this.boton(e, '[data-nota]');
    if (nota) this.abrirNota(nota);
    else if ((e.target as Element).closest('.globo')) clearTimeout(this.relojNota);
  }

  protected salir(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return;
    if (this.boton(e, '[data-parte]')) {
      clearTimeout(this.relojParte);
      clearTimeout(this.relojSalida);
      this.parteEnEspera = null;
      this.relojSalida = window.setTimeout(() => this.resaltar(null), 130);
    }
    if (this.boton(e, '[data-nota], .globo')) {
      clearTimeout(this.relojNota);
      this.relojNota = window.setTimeout(() => this.cerrarNotas(), 130);
    }
  }

  protected enfocar(e: FocusEvent): void {
    if (!(e.target as Element).matches(':focus-visible')) return;
    const parte = this.boton(e, '[data-parte]')?.dataset['parte'] as Parte | undefined;
    if (parte) this.resaltar(parte);
    const nota = this.boton(e, '[data-nota]');
    if (nota) this.abrirNota(nota);
  }

  protected desenfocar(e: FocusEvent): void {
    if (this.boton(e, '[data-parte]')) this.resaltar(null);
    if (this.boton(e, '[data-nota]')) this.cerrarNotas();
  }

  protected pulsar(e: MouseEvent): void {
    const raton = (e as PointerEvent).pointerType === 'mouse';
    const parte = this.boton(e, '[data-parte]')?.dataset['parte'] as Parte | undefined;
    if (parte) this.resaltar(!raton && parte === this.resaltada ? null : parte);
    const nota = this.boton(e, '[data-nota]');
    if (nota) {
      e.preventDefault(); // popovertarget solo está para que el cierre ligero no cuente al propio botón
      if (!raton && this.globo(nota).matches(':popover-open')) this.cerrarNotas();
      else this.abrirNota(nota);
    }
  }

  private globo(boton: HTMLElement): HTMLElement {
    return this.uno('#' + boton.dataset['nota']);
  }

  private abrirNota(boton: HTMLElement): void {
    clearTimeout(this.relojNota);
    const globo = this.globo(boton);
    if (globo.matches(':popover-open')) return;
    globo.showPopover();
    const b = boton.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = globo;
    globo.style.left = `${limitar(b.left + b.width / 2 - w / 2, 8, document.documentElement.clientWidth - w - 8)}px`;
    globo.style.top = `${b.top - h - 8 < 8 ? b.bottom + 8 : b.top - h - 8}px`;
  }

  private cerrarNotas(): void {
    this.todos('.globo:popover-open').forEach((g) => g.hidePopover());
  }

  // ---------- Índice lateral ----------

  protected irA(i: number): void {
    this.todos('.capitulo')[i].scrollIntoView({ behavior: this.quieta ? 'auto' : 'smooth' });
  }

  /** Las rayitas crecen en campana alrededor del cursor y la etiqueta lo sigue. */
  protected rondar(y: number | null): void {
    const nombre = this.uno('.indice-nombre');
    let cerca = 0;
    let menor = Infinity;
    this.todos('.indice button').forEach((b, i) => {
      const r = b.getBoundingClientRect();
      const d = y === null ? Infinity : y - (r.top + r.height / 2);
      if (Math.abs(d) < menor) [menor, cerca] = [Math.abs(d), i];
      (b.firstElementChild as HTMLElement).style.setProperty('--extra', `${18 * Math.exp(-(d * d) / (2 * 24 * 24))}`);
    });
    nombre.classList.toggle('a-la-vista', y !== null);
    if (y === null) return;
    nombre.textContent = `${String(cerca + 1).padStart(2, '0')} ${FIGURAS[cerca]}`;
    nombre.style.transform = `translateY(${y - this.uno('.indice').getBoundingClientRect().top}px) translateY(-50%)`;
  }

  protected rondarFoco(e: Event): void {
    const r = (e.target as Element).getBoundingClientRect();
    this.rondar(r.top + r.height / 2);
  }

  // ---------- Controles del marco ----------

  private tocado(): void {
    this.usado.set(true);
    this.impulso = 0;
    this.pedirCuadro();
  }

  protected agarrar(e: PointerEvent): void {
    if (!this.listo() || e.button !== 0 || (e.target as Element).closest('.pastilla')) return;
    this.marco.setPointerCapture(e.pointerId);
    this.arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
    this.tocado();
  }

  protected tocar(e: PointerEvent): void {
    const enControles = (e.target as Element).closest('.pastilla');
    const r = this.marco.getBoundingClientRect();
    this.toque = !this.listo() || this.quieta || enControles ? null : [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    if (this.toque && this.capitulo() > 2) this.tocada.set(true);
    this.escribir();
  }

  protected dejarDeTocar(): void {
    this.toque = null;
    this.escribir();
  }

  protected arrastrar(e: PointerEvent): void {
    this.tocar(e);
    const a = this.arrastre;
    if (!a || a.id !== e.pointerId) return;
    const dx = (e.clientX - a.x) * 0.0075;
    this.giro += dx;
    // En táctil lo vertical es desplazar la página
    if (e.pointerType !== 'touch') this.inclinacion = limitar(this.inclinacion + (e.clientY - a.y) * 0.006, -1.1, 1.1);
    const velocidad = dx / Math.max((e.timeStamp - a.t) / 1000, 0.008);
    this.arrastre = { id: a.id, x: e.clientX, y: e.clientY, t: e.timeStamp };
    this.impulso = limitar(velocidad, -8, 8);
    this.pedirCuadro();
  }

  protected soltar(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') this.dejarDeTocar();
    if (this.arrastre?.id !== e.pointerId) return;
    // Sin impulso si se detuvo antes de soltar
    if (this.quieta || e.type !== 'pointerup' || e.timeStamp - this.arrastre.t > 80) this.impulso = 0;
    this.arrastre = null;
    this.pedirCuadro();
  }

  protected teclaMarco(e: KeyboardEvent): void {
    if (e.target !== e.currentTarget || !this.listo() || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowLeft':
        this.giro -= 0.2;
        break;
      case 'ArrowRight':
        this.giro += 0.2;
        break;
      case 'ArrowUp':
        this.inclinacion = limitar(this.inclinacion - 0.16, -1.1, 1.1);
        break;
      case 'ArrowDown':
        this.inclinacion = limitar(this.inclinacion + 0.16, -1.1, 1.1);
        break;
      case '+':
      case '=':
        this.acercarVista(1.25);
        break;
      case '-':
        this.acercarVista(0.8);
        break;
      case '0':
        this.restablecer();
        break;
      default:
        return;
    }
    e.preventDefault();
    this.tocado();
  }

  private rueda(e: WheelEvent): void {
    if (!e.ctrlKey || !this.listo()) return; // la rueda normal desplaza la página
    e.preventDefault();
    this.acercarVista(Math.exp(-limitar(e.deltaY, -100, 100) * 0.003));
  }

  protected acercarVista(factor: number): void {
    this.zoom = limitar(this.zoom * factor, 0.6, 5);
    this.tocado();
  }

  protected restablecer(): void {
    this.giro = this.inclinacion = 0;
    this.zoom = 1;
    this.tocado();
  }

  protected elegirTela(i: number): void {
    this.tela.set(i % TELAS.length);
    this.pedirCuadro();
  }

  protected bordar(): void {
    if (this.sosteniendo()) return;
    if (this.propio >= 1) {
      this.propio = this.bordado = 0;
      this.porcentaje.set(0);
    }
    this.sosteniendo.set(true);
    this.pedirCuadro();
  }

  protected bordarConPuntero(e: PointerEvent): void {
    if (e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.bordar();
  }

  protected bordarConTecla(e: KeyboardEvent): void {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) this.bordar();
  }

  protected dejarDeBordar(): void {
    this.sosteniendo.set(false);
    this.pedirCuadro();
  }

  /** Lectores de pantalla: mandan un clic sin puntero ni tecla, que avanza un tramo. */
  protected clicBordar(e: MouseEvent): void {
    if (e.detail !== 0) return;
    this.propio = this.propio >= 1 ? 0 : Math.min(1, this.propio + 0.2);
    this.porcentaje.set(Math.floor(this.propio * 100));
    this.pedirCuadro();
  }
}
