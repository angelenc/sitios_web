import { Component, ElementRef, effect, input, viewChild } from '@angular/core';
import { CapaPrenda } from '../../models/producto.model';
import { colorearPrenda, precargarVariantes } from '../../utils/colorear';

const DURACION_FUNDIDO = 280;

/**
 * Recorte real de la playera (con transparencia) sobre un campo cuadrado.
 * Con `color` muestra la variante: solo cambia el color base; franjas de otro tono, logos y botones se conservan.
 *
 * Cambio de color: dos capas completas. La nueva variante se genera y decodifica antes de mostrarse,
 * se funde encima de la actual (solo opacidad, nunca filtros) y al terminar reemplaza a la de abajo.
 * Nunca se ve una variante a medio pintar ni la foto original de paso.
 */
@Component({
  selector: 'app-prenda-recortada',
  template: `
    <div class="cuerpo">
      <img #atras class="atras" [alt]="alt()" decoding="async" [attr.loading]="perezoso() ? 'lazy' : null" />
      <img #frente class="frente" alt="" aria-hidden="true" decoding="async" />
      <!-- Destello del cambio de color: recortado a la silueta de la prenda, nunca toca el fondo -->
      <span #brillo class="brillo" aria-hidden="true"></span>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      place-items: center;
      aspect-ratio: 4 / 5;
      width: 100%;
      padding: 9% 0;
      box-sizing: border-box;
      border-radius: 12px 12px 0 0;
      background: var(--prenda-fondo, radial-gradient(circle at 50% 35%, #fbf8f2 0%, var(--papel-2) 75%));
    }
    .cuerpo {
      position: relative;
      height: 100%;
      display: inline-block;
      animation: var(--prenda-animacion, flotar 7s ease-in-out infinite);
    }
    img {
      display: block;
      height: 100%;
      width: auto;
      max-width: 100%;
    }
    .atras:not([src]) {
      visibility: hidden;
    }
    .frente {
      position: absolute;
      inset: 0;
      width: 100%;
      opacity: 0;
      pointer-events: none;
    }
    .frente:not([src]) {
      display: none;
    }
    .brillo {
      position: absolute;
      inset: 0;
      pointer-events: none;
      opacity: 0;
      -webkit-mask-size: 100% 100%;
      mask-size: 100% 100%;
      -webkit-mask-repeat: no-repeat;
      mask-repeat: no-repeat;
      background: linear-gradient(105deg, transparent 40%, rgb(255 255 255 / 0.6) 50%, transparent 60%) no-repeat;
      background-size: 260% 100%;
      background-position: 130% 0;
      mix-blend-mode: screen;
    }
    @keyframes flotar {
      50% {
        transform: translateY(-6px);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .cuerpo {
        animation: none;
      }
    }
  `,
})
export class PrendaRecortadaComponent {
  readonly src = input.required<string>();
  readonly alt = input('');
  /** Color hexadecimal de la variante; null muestra la prenda original. */
  readonly color = input<string | null>(null);
  /** Capas de la prenda y su color por variante. */
  readonly capas = input<readonly CapaPrenda[]>([]);
  /** Colores a generar en segundo plano para que el cambio sea inmediato. */
  readonly variantes = input<readonly string[]>([]);
  /** En listas largas la imagen se descarga cuando la tarjeta está por verse. */
  readonly perezoso = input(false);

  private readonly atras = viewChild.required<ElementRef<HTMLImageElement>>('atras');
  private readonly frente = viewChild.required<ElementRef<HTMLImageElement>>('frente');
  private readonly brillo = viewChild.required<ElementRef<HTMLSpanElement>>('brillo');
  private fundido: Animation | null = null;
  private turno = 0;

  constructor() {
    effect(() => {
      const src = this.src();
      const hex = this.color();
      const capas = this.capas();
      const turno = ++this.turno;
      const destino = hex ? colorearPrenda(src, hex, capas) : Promise.resolve(src);
      destino.then((url) => {
        if (turno === this.turno) void this.mostrar(url, turno);
      });
    });

    effect(() => {
      const hexes = this.variantes();
      if (hexes.length) precargarVariantes(this.src(), hexes, this.capas());
    });
  }

  private async mostrar(url: string, turno: number): Promise<void> {
    const atras = this.atras().nativeElement;
    const frente = this.frente().nativeElement;
    this.terminarFundido();
    if (atras.getAttribute('src') === url) return;

    // Primera imagen: sin fundido, aparece ya completa
    if (!atras.getAttribute('src')) {
      atras.src = url;
      return;
    }

    frente.style.opacity = '';
    frente.src = url;
    try {
      await frente.decode();
    } catch {
      /* si no decodifica, se muestra igual al cargar */
    }
    if (turno !== this.turno) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.fijar(url);
      return;
    }
    this.fundido = frente.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: DURACION_FUNDIDO,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
      fill: 'forwards',
    });
    this.fundido.finished.then(() => turno === this.turno && this.terminarFundido()).catch(() => undefined);
    this.destello();
  }

  /**
   * Una pasada de luz sobre la tela al cambiar de color, como un tejido que gira hacia la luz. La silueta de la foto
   * original sirve de máscara solo mientras dura el destello: así las tarjetas en reposo no cargan una máscara por prenda.
   */
  private destello(): void {
    const brillo = this.brillo().nativeElement;
    const mascara = `url("${this.src()}")`;
    brillo.style.setProperty('-webkit-mask-image', mascara);
    brillo.style.setProperty('mask-image', mascara);
    brillo
      .animate(
        [
          { opacity: 0, backgroundPosition: '130% 0' },
          { opacity: 1, offset: 0.25 },
          { opacity: 0, backgroundPosition: '-30% 0' },
        ],
        { duration: 900, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' },
      )
      .finished.then(() => {
        brillo.style.removeProperty('-webkit-mask-image');
        brillo.style.removeProperty('mask-image');
      })
      .catch(() => undefined);
  }

  /** Si hay un fundido en curso, la capa de arriba pasa abajo completa y la de arriba se vacía. */
  private terminarFundido(): void {
    const frente = this.frente().nativeElement;
    const url = frente.getAttribute('src');
    if (this.fundido) {
      this.fundido.cancel();
      this.fundido = null;
      if (url) this.fijar(url);
    } else if (url) {
      frente.removeAttribute('src');
    }
  }

  /** Pasa `url` a la capa de abajo; la de arriba sigue visible hasta que la de abajo ya está decodificada. */
  private fijar(url: string): void {
    const atras = this.atras().nativeElement;
    const frente = this.frente().nativeElement;
    frente.style.opacity = '1';
    atras.src = url;
    atras
      .decode()
      .catch(() => undefined)
      .then(() => {
        if (frente.getAttribute('src') !== url) return;
        frente.removeAttribute('src');
        frente.style.opacity = '';
      });
  }
}
