import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { CatalogoService } from '../../../services/catalogo.service';
import { deHombre, deMujer } from '../../../utils/tallas';
import { reducirMovimiento } from '../../../utils/movimiento';
import { PrendaRecortadaComponent } from '../../prenda-recortada/prenda-recortada.component';
import { PASOS, Paso } from '../ventana-categoria/apartados';

/** Momento (ms desde que empieza la escena) y lo que ocurre en él. */
type Evento = readonly [number, () => void];
interface Escena {
  vista: 'prenda' | 'color' | 'bordado' | 'talla' | 'piezas' | 'datos' | 'envio';
  titulo: string;
  texto: string;
  dura: number;
  /** Deja la escena como al principio: se puede volver a ella en cualquier momento. */
  preparar: () => void;
  guion: readonly Evento[];
}

/** Tamaño del lienzo donde se dibujan las escenas; se escala entero para que quepa. */
const ANCHO = 560;
const ALTO = 400;
const PIEZAS = 12;
/** Lo que tarda en apagarse la última escena antes de repetir (ms). */
const FUNDIDO = 300;
const DATOS = [
  { etiqueta: 'Nombre completo', valor: 'Laura Méndez' },
  { etiqueta: 'Correo', valor: 'laura@ejemplo.com' },
  { etiqueta: 'Dirección de envío', valor: 'Av. Reforma 100, CDMX' },
];

/** Puntadas del bordado: zigzag que rellena la estrella y después las letras. La aguja y el hilo siguen el mismo camino. */
const PUNTADAS = (() => {
  let d = 'M66 30';
  for (let y = 30, i = 0; y <= 146; y += 7, i++) d += `L${i % 2 ? 66 : 174} ${y}L${i % 2 ? 66 : 174} ${y + 7}`;
  for (let x = 28, i = 0; x <= 212; x += 7, i++) d += `L${x} ${i % 2 ? 206 : 168}L${x + 7} ${i % 2 ? 206 : 168}`;
  return d;
})();

/**
 * «Bordado incluido»: cómo se cotiza, contado como un video de seis escenas. Un cursor hace cada acción sobre copias
 * de los controles reales y, al terminar, la escena se desliza a la izquierda. No envía nada.
 *
 * Los tres pasos del catálogo («modelo», «talla» y «cotiza») son videos cortos con esas mismas escenas: se repiten sin
 * parar, sin pausa y con la cámara fija.
 *
 * Todo sale de un solo reloj (`t`): así la barra de avance, el cursor y las acciones van juntos y la pausa los detiene a la vez.
 */
@Component({
  selector: 'app-demo-cotizacion',
  imports: [PrendaRecortadaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './demo-cotizacion.component.html',
  styleUrl: './demo-cotizacion.component.scss',
  host: { '[class.pausa]': 'pausa()', '[class.quieta]': 'quieto', '[class.continua]': 'continuo()' },
})
export class DemoCotizacionComponent {
  readonly capitulo = input<'bordado' | Paso>('bordado');
  protected readonly continuo = computed(() => this.capitulo() !== 'bordado');
  /** Número del paso en «Cómo cotizar». */
  protected readonly numero = computed(() => PASOS.indexOf(this.capitulo() as Paso) + 1);

  /** «Empezar mi cotización»: la bienvenida entra al catálogo. */
  readonly empezar = output<void>();

  private readonly catalogo = inject(CatalogoService);
  protected readonly quieto = reducirMovimiento();
  protected readonly prenda = this.catalogo.porSlug('polo-trimen')!;
  protected readonly cartas = computed(() => ['polo-versa', 'polo-trimen', this.continuo() ? 'camisa-elegant' : 'polo-mariner'].map((s) => this.catalogo.porSlug(s)!));
  protected readonly colores = this.prenda.colores;
  protected readonly hexes = [this.hex('Azul'), this.hex('Verde')];
  protected readonly variantes = computed(() => (this.continuo() ? this.colores.map((c) => c.hex) : this.hexes));
  protected readonly tallas = deHombre(this.prenda.tallas);
  protected readonly datos = DATOS;
  protected readonly puntadas = PUNTADAS;
  protected readonly confeti = Array.from({ length: 10 }, (_, i) => i);

  protected readonly paso = signal(0);
  protected readonly pausa = signal(false);
  protected readonly terminado = signal(false);

  protected readonly senalada = signal('');
  protected readonly elegida = signal(false);
  protected readonly color = signal<string | null>(null);
  protected readonly hexActual = computed(() => (this.color() ? this.hex(this.color()!) : null));
  protected readonly cosiendo = signal(false);
  protected readonly incluido = signal(false);
  protected readonly talla = signal('');
  /** Escenas de talla: la prenda crece con la posición elegida de su lista. */
  protected readonly modelosTalla = [
    { genero: 'Hombre', prenda: this.catalogo.porSlug('polo-versa')! },
    { genero: 'Mujer', prenda: this.catalogo.porSlug('camisa-elegant')! },
  ].map((m, i) => ({ ...m, tallas: (i ? deMujer : deHombre)(m.prenda.tallas) }));
  protected readonly medidas = signal<readonly number[]>([0, 0]);
  /** El hueco entre repeticiones: la cinta vuelve al principio sin deslizarse. */
  protected readonly corte = signal(false);
  protected readonly piezas = signal(1);
  protected readonly reparto = signal({ azul: 0, verde: 0 });
  /** Letras escritas en total, sumando los tres campos. */
  protected readonly letras = signal(0);
  protected readonly escrito = computed(() => {
    let quedan = this.letras();
    return DATOS.map(({ valor }) => {
      const n = Math.min(valor.length, Math.max(0, quedan));
      const activo = quedan >= 0 && quedan < valor.length;
      quedan -= valor.length;
      return { texto: valor.slice(0, n), activo };
    });
  });
  protected readonly envio = signal<'resumen' | 'aviso' | 'sobre' | 'vuela' | 'listo'>('resumen');

  private readonly cotizacion: readonly Escena[] = [
    {
      vista: 'prenda',
      titulo: 'Elige tu prenda',
      texto: 'Recorre el catálogo y abre la que te guste: playeras, camisas, cocina o gorras.',
      dura: 5200,
      preparar: () => (this.senalada.set(''), this.elegida.set(false)),
      guion: [
        [500, () => this.ir('.c0')],
        [1200, () => this.senalada.set('polo-versa')],
        [1700, () => this.ir('.c2')],
        [2300, () => this.senalada.set(this.cartas()[2].slug)],
        [2700, () => this.ir('.c1')],
        [3200, () => this.senalada.set('polo-trimen')],
        [3500, () => this.pulsar()],
        [3650, () => (this.elegida.set(true), this.acercar('.c1', 1.12))],
      ],
    },
    {
      vista: 'color',
      titulo: 'Ponle tu color',
      texto: 'Prueba los colores y mira cómo cambia la tela al instante, con su luz y sus pliegues.',
      dura: 6000,
      preparar: () => this.color.set(null),
      guion: [
        [600, () => this.ir('.k-Azul')],
        [1300, () => this.acercar('.k-Verde', 1.1)],
        [1500, () => (this.pulsar(), this.color.set('Azul'))],
        [3300, () => this.ir('.k-Verde')],
        [3950, () => (this.pulsar(), this.color.set('Verde'))],
        [4900, () => this.acercar('.muestra', 1.16)],
      ],
    },
    {
      vista: 'bordado',
      titulo: 'Tu bordado va incluido',
      texto: 'Tu logo, puntada a puntada. Una pieza, un bordado, sin costo aparte.',
      dura: 7000,
      preparar: () => (this.cosiendo.set(false), this.incluido.set(false)),
      guion: [
        [450, () => (this.cosiendo.set(true), this.acercar('.bastidor', 1.14))],
        [4700, () => this.acercar('', 1)],
        [4800, () => this.ir('.sello')],
        [5500, () => (this.pulsar(), this.incluido.set(true))],
      ],
    },
    {
      vista: 'piezas',
      titulo: 'Talla y piezas',
      texto: 'Marca la talla, di cuántas piezas necesitas y repártelas entre los colores.',
      dura: 7200,
      preparar: () => (this.talla.set(''), this.piezas.set(1), this.reparto.set({ azul: 0, verde: 0 })),
      guion: [
        [600, () => this.ir('.t36')],
        [1350, () => (this.pulsar(), this.talla.set('36'))],
        [2000, () => (this.ir('.mas'), this.acercar('.mas', 1.14))],
        [2700, () => this.pulsar()],
        ...Array.from({ length: PIEZAS - 1 }, (_, i): Evento => [2750 + i * 95, () => this.piezas.set(i + 2)]),
        [4050, () => this.ir('.r-azul')],
        [4650, () => (this.pulsar(), this.reparto.set({ azul: 8, verde: 0 }))],
        [5150, () => this.ir('.r-verde')],
        [5650, () => (this.pulsar(), this.reparto.set({ azul: 8, verde: 4 }))],
        [6200, () => this.acercar('', 1)],
      ],
    },
    {
      vista: 'datos',
      titulo: 'Tus datos',
      texto: 'Ya en el carrito, tu nombre, tu correo y tu dirección: así te llega la copia y sabemos a dónde enviarlo.',
      dura: 5600,
      preparar: () => this.letras.set(0),
      guion: [
        [450, () => (this.ir('.d0'), this.acercar('.d0', 1.1))],
        [1050, () => this.pulsar()],
        ...this.teclear(0, 1150),
        [2000, () => this.ir('.d1')],
        ...this.teclear(1, 2300),
        [3250, () => (this.ir('.d2'), this.acercar('.d2', 1.1))],
        ...this.teclear(2, 3500),
        [4850, () => this.acercar('', 1)],
      ],
    },
    {
      vista: 'envio',
      titulo: 'Cotiza y listo',
      texto: 'Confirmas, y te llega una copia a tu correo. El equipo la revisa y te responde.',
      dura: 7800,
      preparar: () => this.envio.set('resumen'),
      guion: [
        [900, () => this.ir('.b-cotizar')],
        [1700, () => this.pulsar()],
        [1900, () => this.envio.set('aviso')],
        [2500, () => this.ir('.b-acepto')],
        [3250, () => this.pulsar()],
        [3450, () => this.envio.set('sobre')],
        [3900, () => this.apartar()],
        [4600, () => this.envio.set('vuela')],
        [5250, () => this.envio.set('listo')],
      ],
    },
  ];

  /** Un clic en cada color de la prenda, uno tras otro. */
  private readonly todosLosColores: Escena = {
    ...this.cotizacion[1],
    dura: 1200 + this.colores.length * 1500,
    guion: this.colores.flatMap((c, i): Evento[] => [
      [500 + i * 1500, () => this.ir('.k-' + c.nombre)],
      [1250 + i * 1500, () => (this.pulsar(), this.color.set(c.nombre))],
    ]),
  };

  protected readonly escenas = computed<readonly Escena[]>(() => {
    const [prenda, , , , datos, envio] = this.cotizacion;
    return {
      bordado: this.cotizacion,
      modelo: [prenda, this.todosLosColores],
      talla: [
        this.escenaTalla(0, 'Hombre: 28 a 48', 'Las tallas de hombre van en números. Toca la tuya en la ficha de la prenda.', [4, 10, 6]),
        this.escenaTalla(1, 'Mujer: XCH a XXXG', 'Las tallas de mujer van por letra, de la más chica a la más grande.', [2, 6, 3]),
      ],
      cotiza: [datos, envio],
    }[this.capitulo()];
  });

  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly pista = viewChild.required<ElementRef<HTMLElement>>('pista');
  private escala = 1;
  private t = 0;
  private siguiente = 0;
  private fundido?: Animation;

  constructor() {
    let cuadro = 0;
    let previo = 0;
    const tamano = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = this.raiz.querySelector('.pantalla')!;
      this.escala = Math.min(clientWidth / (ANCHO + 24), clientHeight / (ALTO + 24));
      this.raiz.style.setProperty('--k', String(this.escala));
    });
    afterNextRender(() => {
      tamano.observe(this.raiz);
      this.saltar(0);
      if (this.quieto) return;
      const correr = (ahora: number) => {
        // Tope: al volver de otra pestaña la escena sigue donde iba
        const dt = Math.min(100, ahora - (previo || ahora));
        previo = ahora;
        if (!this.pausa() && !this.terminado()) this.avanzar(dt);
        cuadro = requestAnimationFrame(correr);
      };
      cuadro = requestAnimationFrame(correr);
    });
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(cuadro);
      tamano.disconnect();
    });
  }

  /** Empieza la escena `i` desde el principio. Sin movimiento se muestra ya terminada. */
  protected saltar(i: number): void {
    this.paso.set(i);
    this.corte.set(false);
    this.terminado.set(this.quieto && !this.continuo() && i === this.escenas().length - 1);
    this.t = 0;
    this.siguiente = 0;
    this.acercar('', 1);
    this.escenas()[i].preparar();
    this.apartar();
    this.pintarAvance();
    if (this.quieto) this.escenas()[i].guion.forEach(([, hacer]) => hacer());
  }

  /** En pantallas táctiles, tocar la escena la detiene o la reanuda; con ratón basta con pasar por encima. */
  protected tocar(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' && !this.continuo()) this.pausa.update((v) => !v);
  }

  protected conRaton(e: PointerEvent, dentro: boolean): void {
    if (e.pointerType === 'mouse' && !this.continuo()) this.pausa.set(dentro);
  }

  private avanzar(dt: number): void {
    const { guion, dura } = this.escenas()[this.paso()];
    const ultima = this.paso() === this.escenas().length - 1;
    this.t += dt;
    while (this.siguiente < guion.length && guion[this.siguiente][0] <= this.t) guion[this.siguiente++][1]();
    this.pintarAvance();
    if (this.corte() && this.t > 100) this.corte.set(false);
    if (this.continuo() && ultima && !this.fundido && this.t > dura - FUNDIDO)
      this.fundido = this.pista().nativeElement.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FUNDIDO, fill: 'forwards' });
    if (this.t < dura) return;
    if (!ultima) this.saltar(this.paso() + 1);
    else if (this.continuo()) this.repetir();
    else this.terminado.set(true);
  }

  private repetir(): void {
    this.escenas().forEach((e) => e.preparar());
    this.saltar(0);
    this.corte.set(true);
    this.pista().nativeElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 80, fill: 'backwards' });
    this.fundido?.cancel();
    this.fundido = undefined;
  }

  private pintarAvance(): void {
    const parte = this.quieto ? 1 : Math.min(1, this.t / this.escenas()[this.paso()].dura);
    this.raiz.style.setProperty('--avance', parte.toFixed(4));
  }

  private get camara(): HTMLElement {
    return this.pista().nativeElement.children[this.paso()].querySelector<HTMLElement>('.camara')!;
  }

  /** Centro de un elemento en coordenadas del lienzo, sin contar el acercamiento de la cámara. */
  private centro(selector: string): [number, number] {
    const camara = this.camara;
    let el = camara.querySelector<HTMLElement>(selector)!;
    let [x, y] = [el.offsetWidth / 2, el.offsetHeight / 2];
    while (el !== camara) {
      x += el.offsetLeft;
      y += el.offsetTop;
      el = el.offsetParent as HTMLElement;
    }
    return [x, y];
  }

  private ir(selector: string): void {
    if (this.quieto) return; // sin movimiento no hay cursor
    const [x, y] = this.centro(selector);
    this.camara.querySelector<HTMLElement>('.cursor')!.style.transform = `translate(${x}px, ${y}px)`;
  }

  /** El cursor sale de la escena para no tapar el final. */
  private apartar(): void {
    this.camara.querySelector<HTMLElement>('.cursor')!.style.transform = '';
  }

  private pulsar(): void {
    if (this.quieto) return;
    const [flecha, onda] = this.camara.querySelector('.cursor')!.children;
    flecha.animate([{ scale: 1 }, { scale: 0.78 }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
    onda.animate([{ opacity: 0.9, transform: 'scale(0.2)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }

  /** Acerca la cámara hacia un elemento (o la devuelve al plano general). */
  private acercar(selector: string, zoom: number): void {
    if (this.continuo()) return;
    const [x, y] = selector && !this.quieto ? this.centro(selector) : [ANCHO / 2, ALTO / 2];
    // En el celular el lienzo ya llena el ancho: acercarse mucho cortaría los lados
    const z = this.quieto ? 1 : 1 + (zoom - 1) * (this.escala < 0.7 ? 0.35 : 1);
    // De lado se mueve poco: el contenido no debe salirse de la pantalla
    this.camara.style.transform = `translate(${(ANCHO / 2 - x) * (z - 1) * 0.5}px, ${(ALTO / 2 - y) * (z - 1) * 1.6}px) scale(${z})`;
  }

  /** El cursor marca varias tallas (posiciones de la lista) y la prenda cambia de tamaño con cada una. */
  private escenaTalla(quien: number, titulo: string, texto: string, marcas: readonly number[]): Escena {
    const medir = (i: number) => this.medidas.update((m) => m.map((v, k) => (k === quien ? i : v)));
    return {
      vista: 'talla',
      titulo,
      texto,
      dura: 900 + marcas.length * 1700,
      preparar: () => medir(0),
      guion: marcas.flatMap((i, n): Evento[] => [
        [500 + n * 1700, () => this.ir('.m' + i)],
        [1250 + n * 1700, () => (this.pulsar(), medir(i))],
      ]),
    };
  }

  /** De 0.7 en la talla más chica a 1 en la más grande: solo guía visual, el catálogo no trae centímetros. */
  protected ancho(quien: number): number {
    return 0.7 + (0.3 * this.medidas()[quien]) / (this.modelosTalla[quien].tallas.length - 1);
  }

  private teclear(campo: number, desde: number): Evento[] {
    const antes = DATOS.slice(0, campo).reduce((n, d) => n + d.valor.length, 0);
    return Array.from(DATOS[campo].valor, (_, i): Evento => [desde + i * 48, () => this.letras.set(antes + i + 1)]);
  }

  private hex(nombre: string): string {
    return this.prenda.colores.find((c) => c.nombre === nombre)!.hex;
  }
}
