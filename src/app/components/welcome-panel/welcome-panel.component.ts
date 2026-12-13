import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

/** Sección que elige el usuario: cada una cambia el neón dominante y los textos. */
interface Pestana {
  id: 'hombre' | 'mujer' | 'novedades';
  etiqueta: string;
  neon: string;
  kicker: string;
  titular: string;
  texto: string;
}

const PESTANAS: readonly Pestana[] = [
  {
    id: 'hombre',
    etiqueta: 'Hombre',
    neon: '#00F0FF',
    kicker: 'Polos · Hombre',
    titular: 'Tu equipo, con estilo propio.',
    texto: 'Polos de piqué y dry fit con tu logo bordado. Tallas 28 a 48.',
  },
  {
    id: 'mujer',
    etiqueta: 'Mujer',
    neon: '#FF2E97',
    kicker: 'Polos · Mujer',
    titular: 'Uniforme que sí se luce.',
    texto: 'Cortes pensados para ella, de XCH a XXXG, en los colores de tu marca.',
  },
  {
    id: 'novedades',
    etiqueta: 'Novedades',
    neon: '#C6FF00',
    kicker: 'Novedades',
    titular: 'Nueva colección ya en catálogo.',
    texto: 'Conoce los últimos modelos y pide tu cotización sin compromiso.',
  },
];

const FRASES = ['Nueva colección', 'Bordado incluido', 'Piqué y dry fit', 'Tallas 28–48', 'Cotiza sin compromiso'];
const COLORES_PARTICULA = ['#FF2E97', '#00F0FF', '#8A2BE2', '#C6FF00'];

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  c: string;
}

/** Verdadero si el usuario pidió menos movimiento (el panel se muestra estático). */
function sinMovimiento(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Panel de bienvenida "Noche Uni +": fondo oscuro, acentos neón y motion graphics.
 * Componente aislado (estilos con prefijo `wlc-`, sin dependencias del resto del proyecto).
 * Mismo contrato de salida que `app-bienvenida`: `entrando` al empezar a salir y `cerrada` al terminar.
 */
@Component({
  selector: 'app-welcome-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './welcome-panel.component.html',
  styleUrl: './welcome-panel.component.css',
  host: {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'Bienvenida a Uni +',
    '[class.wlc-listo]': 'listo()',
    '[class.wlc-saliendo]': 'saliendo()',
    '[class.wlc-grande]': 'grande()',
    '[style.--wlc-neon]': 'pestana().neon',
    '(pointermove)': 'mover($event)',
    '(pointerover)': 'sobre($event)',
    '(wheel)': 'rueda($event)',
    '(touchstart)': 'tocar($event)',
    '(touchmove)': 'deslizar($event)',
    '(keydown.escape)': 'entrar()',
    '(keydown.tab)': 'atrapar($event)',
  },
})
export class WelcomePanelComponent {
  /** Se emite al empezar la salida, para que el catálogo arranque su propia entrada a la vez. */
  readonly entrando = output<void>();
  readonly cerrada = output<void>();

  protected readonly pestanas = PESTANAS;
  protected readonly frases = FRASES;
  protected readonly pestana = signal<Pestana>(PESTANAS[0]);
  protected readonly palabras = computed(() => this.pestana().titular.split(' '));
  protected readonly listo = signal(false);
  protected readonly saliendo = signal(false);
  /** El halo del cursor crece sobre elementos interactivos. */
  protected readonly grande = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly halo = viewChild.required<ElementRef<HTMLElement>>('halo');
  private readonly principal = viewChild.required<ElementRef<HTMLButtonElement>>('principal');

  private readonly reducido = sinMovimiento();
  private ctx: CanvasRenderingContext2D | null = null;
  private ancho = 0;
  private alto = 0;
  private dpr = 1;
  private particulas: Particula[] = [];
  private readonly raton = { x: 0, y: 0, activo: false };
  private readonly posHalo = { x: 0, y: 0 };
  private readonly par = { x: 0, y: 0 };
  private raf = 0;
  private fragmento?: string;
  private cerradoYa = false;
  private inicioY = 0;
  private readonly temporizadores: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    // Sin scroll de fondo mientras el panel está abierto
    document.body.style.overflow = 'hidden';
    this.destroyRef.onDestroy(() => {
      document.body.style.overflow = '';
      cancelAnimationFrame(this.raf);
      this.temporizadores.forEach(clearTimeout);
    });

    afterNextRender(() => {
      this.principal().nativeElement.focus({ preventScroll: true });
      // Preloader neón breve; sin movimiento se muestra todo de inmediato
      this.listo.set(this.reducido);
      if (!this.reducido) this.temporizadores.push(setTimeout(() => this.listo.set(true), 900));
      this.iniciarFondo();
    });
  }

  // ── Selector ───────────────────────────────────────────────
  protected elegir(p: Pestana): void {
    this.pestana.set(p);
  }

  // ── Salida ─────────────────────────────────────────────────
  protected entrar(fragmento?: string): void {
    if (this.saliendo()) return;
    // Tras la transición el catálogo ya es visible: ahí se desplaza al apartado pedido
    if (fragmento) this.fragmento = fragmento;
    this.saliendo.set(true);
    this.entrando.emit();
    if (this.reducido) this.cerrar();
    // Respaldo por si la transición no llegara a dispararse
    else this.temporizadores.push(setTimeout(() => this.cerrar(), 1100));
  }

  protected fin(e: TransitionEvent): void {
    if (this.saliendo() && e.target === e.currentTarget && e.propertyName === 'opacity') this.cerrar();
  }

  private cerrar(): void {
    if (this.cerradoYa) return;
    this.cerradoYa = true;
    this.cerrada.emit();
    if (this.fragmento) {
      const fragment = this.fragmento;
      setTimeout(() => this.router.navigate(['/'], { fragment }), 50);
    }
  }

  // ── Entrada del usuario ────────────────────────────────────
  protected mover(e: PointerEvent): void {
    this.raton.x = e.clientX;
    this.raton.y = e.clientY;
    this.raton.activo = true;
  }

  protected sobre(e: PointerEvent): void {
    this.grande.set(!!(e.target as Element).closest('button'));
  }

  protected rueda(e: WheelEvent): void {
    if (e.deltaY > 20) this.entrar();
  }

  protected tocar(e: TouchEvent): void {
    this.inicioY = e.touches[0].clientY;
  }

  /** Deslizar el dedo hacia arriba equivale a desplazarse hacia abajo. */
  protected deslizar(e: TouchEvent): void {
    if (this.inicioY - e.touches[0].clientY > 40) this.entrar();
  }

  /** El foco no sale del panel mientras está abierto. */
  protected atrapar(e: Event): void {
    const ev = e as KeyboardEvent;
    const foco = [...this.host.querySelectorAll<HTMLElement>('button')];
    if (!foco.length) return;
    const i = foco.indexOf(document.activeElement as HTMLElement);
    if (ev.shiftKey && i <= 0) {
      ev.preventDefault();
      foco[foco.length - 1].focus();
    } else if (!ev.shiftKey && i === foco.length - 1) {
      ev.preventDefault();
      foco[0].focus();
    }
  }

  // ── Microinteracciones de botones y tarjeta ────────────────
  /** Botón magnético: se acerca ligeramente al cursor. */
  protected imantar(e: PointerEvent): void {
    if (this.reducido || e.pointerType !== 'mouse') return;
    const b = e.currentTarget as HTMLElement;
    const r = b.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
    const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
    b.style.transform = `translate(${(dx * 12).toFixed(1)}px, ${(dy * 12).toFixed(1)}px)`;
  }

  protected soltar(e: PointerEvent): void {
    (e.currentTarget as HTMLElement).style.transform = '';
  }

  /** Onda de luz al hacer clic (desde el teclado, sale del centro). */
  protected onda(e: MouseEvent): void {
    if (this.reducido) return;
    const b = e.currentTarget as HTMLElement;
    const caja = b.querySelector('.wlc-ondas');
    if (!caja) return;
    const r = b.getBoundingClientRect();
    const o = document.createElement('span');
    o.className = 'wlc-onda';
    o.style.left = `${e.detail === 0 ? r.width / 2 : e.clientX - r.left}px`;
    o.style.top = `${e.detail === 0 ? r.height / 2 : e.clientY - r.top}px`;
    caja.appendChild(o);
    o.addEventListener('animationend', () => o.remove(), { once: true });
  }

  /** Tilt 3D de la tarjeta con brillo que sigue al cursor. */
  protected inclinar(e: PointerEvent): void {
    if (this.reducido) return;
    const t = e.currentTarget as HTMLElement;
    const r = t.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    t.style.setProperty('--wlc-ry', `${((x - 0.5) * 18).toFixed(1)}deg`);
    t.style.setProperty('--wlc-rx', `${((0.5 - y) * 18).toFixed(1)}deg`);
    t.style.setProperty('--wlc-sx', `${(x * 100).toFixed(0)}%`);
    t.style.setProperty('--wlc-sy', `${(y * 100).toFixed(0)}%`);
  }

  protected enderezar(e: PointerEvent): void {
    const t = e.currentTarget as HTMLElement;
    ['--wlc-ry', '--wlc-rx', '--wlc-sx', '--wlc-sy'].forEach((p) => t.style.removeProperty(p));
  }

  // ── Fondo: partículas, halo y parallax (un solo bucle) ─────
  private iniciarFondo(): void {
    if (this.reducido || typeof ResizeObserver === 'undefined') return;
    this.ctx = this.lienzo().nativeElement.getContext('2d');
    if (!this.ctx) return;

    const ro = new ResizeObserver(() => this.medir());
    ro.observe(this.host);
    this.medir();
    this.raton.x = this.posHalo.x = this.ancho / 2;
    this.raton.y = this.posHalo.y = this.alto / 2;

    // Pausa total con la pestaña oculta
    const visibilidad = () => {
      cancelAnimationFrame(this.raf);
      if (!document.hidden) this.raf = requestAnimationFrame(this.fotograma);
    };
    document.addEventListener('visibilitychange', visibilidad);
    this.destroyRef.onDestroy(() => {
      ro.disconnect();
      document.removeEventListener('visibilitychange', visibilidad);
    });
    visibilidad();
  }

  private medir(): void {
    this.ancho = this.host.clientWidth;
    this.alto = this.host.clientHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const c = this.lienzo().nativeElement;
    c.width = Math.round(this.ancho * this.dpr);
    c.height = Math.round(this.alto * this.dpr);
    this.ctx?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // Menos partículas en pantallas pequeñas
    const tope = this.ancho < 700 ? 45 : 90;
    const n = Math.min(tope, Math.max(28, Math.round((this.ancho * this.alto) / 20000)));
    while (this.particulas.length < n) this.particulas.push(this.nuevaParticula());
    this.particulas.length = n;
  }

  private nuevaParticula(): Particula {
    return {
      x: Math.random() * this.ancho,
      y: Math.random() * this.alto,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.1 - Math.random() * 0.25,
      r: 0.8 + Math.random() * 1.8,
      c: COLORES_PARTICULA[Math.floor(Math.random() * COLORES_PARTICULA.length)],
    };
  }

  private readonly fotograma = (): void => {
    this.raf = requestAnimationFrame(this.fotograma);

    // Halo con inercia
    this.posHalo.x += (this.raton.x - this.posHalo.x) * 0.16;
    this.posHalo.y += (this.raton.y - this.posHalo.y) * 0.16;
    this.halo().nativeElement.style.transform = `translate3d(${this.posHalo.x.toFixed(1)}px, ${this.posHalo.y.toFixed(1)}px, 0)`;

    // Parallax: de -1 a 1 según la posición del cursor
    const nx = (this.raton.x / this.ancho - 0.5) * 2;
    const ny = (this.raton.y / this.alto - 0.5) * 2;
    if (Math.abs(nx - this.par.x) > 0.002 || Math.abs(ny - this.par.y) > 0.002) {
      this.par.x += (nx - this.par.x) * 0.08;
      this.par.y += (ny - this.par.y) * 0.08;
      this.host.style.setProperty('--wlc-px', this.par.x.toFixed(3));
      this.host.style.setProperty('--wlc-py', this.par.y.toFixed(3));
    }

    this.pintar();
  };

  private pintar(): void {
    const c = this.ctx;
    if (!c) return;
    c.clearRect(0, 0, this.ancho, this.alto);
    for (const p of this.particulas) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -10) p.y = this.alto + 10;
      if (p.x < -10) p.x = this.ancho + 10;
      else if (p.x > this.ancho + 10) p.x = -10;
      if (this.raton.activo) {
        // Las partículas se apartan del cursor
        const dx = p.x - this.raton.x;
        const dy = p.y - this.raton.y;
        const d = Math.hypot(dx, dy);
        if (d < 120 && d > 0) {
          p.x += (dx / d) * (120 - d) * 0.03;
          p.y += (dy / d) * (120 - d) * 0.03;
        }
      }
      c.fillStyle = p.c;
      c.globalAlpha = 0.14;
      c.beginPath();
      c.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 0.9;
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fill();
    }
  }
}
