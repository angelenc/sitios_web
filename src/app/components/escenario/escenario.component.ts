import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Escena de cada prenda, con el telón de su color (--tono) y una luz tenue que sigue al cursor (appLuzEstudio en el
 * contenedor). La prenda flota entre dos pilares de luz: «cilindros» con un aro que la rodea, o «bloques» con esferas
 * doradas para las gorras. El aro va partido: la mitad de atrás aquí y la de adelante en otra pieza con `frente`, que se
 * pone después de la prenda. Todo son degradados, sin imágenes ni desenfoques. `--piso` sube la escena donde algo tape
 * el fondo. La sombra sobre el telón es un drop-shadow en la tarjeta (`.foto`, catalogo.page.scss).
 */
@Component({
  selector: 'app-escenario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[class]': 'forma()', '[class.frente]': 'frente()' },
  template: `
    @if (frente()) {
      <span class="aro"></span>
    } @else {
      <span class="luz"><span class="luz-foco"></span></span>
      <span class="pilar arriba"><span class="cara"></span></span>
      <span class="pilar abajo"><span class="cara"></span></span>
      @if (forma() === 'cilindros') {
        <span class="aro"></span>
      } @else {
        <i></i><i></i><i></i><i></i>
      }
    }
  `,
  styles: `
    :host {
      --medio: 50%;
      --borde: #fff3d6;
      --lado-claro: #a89a86;
      --lado: #6f6557;
      --lado-oscuro: #3b352e;
      position: absolute;
      inset: 0;
      container-type: size;
      overflow: hidden;
      background: linear-gradient(#1d1a22, #4a4452);
    }
    :host(.frente) {
      background: none;
      pointer-events: none;
    }
    @supports (color: oklch(from red l c h)) {
      :host {
        /* El amarillo oscuro se vuelve oliva: cerca de ese matiz (102) el telón se aclara, sin irse al naranja */
        --telon: oklch(
          from var(--tono) calc(0.4 + 0.44 * max(0, 1 - max(h - 102, 102 - h) / 32))
            clamp(0.065, c, calc(0.125 + 0.035 * max(0, 1 - max(h - 102, 102 - h) / 32)))
            calc(h - 10 * max(0, 1 - max(h - 102, 102 - h) / 32))
        );
        --borde: oklch(from var(--telon) 0.965 calc(c * 0.42) h);
        --lado-claro: oklch(from var(--telon) max(0.7, l + 0.08) calc(c * 1.05) h);
        --lado: oklch(from var(--telon) max(0.52, l - 0.1) c h);
        --lado-oscuro: oklch(from var(--telon) calc(l - 0.12) calc(c * 0.9) h);
      }
      :host(:not(.frente)) {
        /* «in srgb»: con colores oklch el degradado se mezcla en oklab y la primera tarjeta frenaba la bajada ~0,25 s */
        background:
          radial-gradient(
            70% 46% at 50% calc(50% - var(--piso, 0px) * 0.4) in srgb,
            oklch(from var(--telon) max(0.76, l + 0.12) c h / 0.95),
            oklch(from var(--telon) max(0.7, l + 0.1) c h / 0)
          ),
          radial-gradient(
            110% 80% at 50% 50% in srgb,
            var(--telon) 30%,
            oklch(
              from var(--telon) calc(l - 0.22 + 0.28 * max(0, l - 0.4))
                calc(c * 0.75 + 0.05 * max(0, l - 0.4)) h
            )
          );
      }
    }
    span,
    i {
      position: absolute;
    }
    .luz {
      inset: 0;
      opacity: 0.65;
      transition: opacity 0.5s ease-out;
    }
    :host-context(.viva:hover) .luz {
      opacity: 1;
    }
    .luz-foco {
      top: -22%;
      left: -40%;
      width: 150%;
      aspect-ratio: 1;
      background: radial-gradient(
        closest-side,
        rgb(255 244 224 / 0.19),
        rgb(255 244 224 / 0.12) 40%,
        rgb(255 244 224 / 0.04) 72%,
        transparent
      );
    }

    /* ---------- Pilares: el de arriba es el de abajo volteado ---------- */
    .pilar {
      --ancho: min(36cqw, 210px);
      --alto-cara: calc(var(--ancho) * 0.11);
      left: calc(50% - var(--ancho) / 2);
      width: var(--ancho);
      background: linear-gradient(
        97deg,
        var(--lado-oscuro),
        var(--lado) 38%,
        var(--lado-claro) 82%,
        var(--lado)
      );
    }
    .abajo {
      top: calc(87% - var(--piso, 0px) * 0.35);
      bottom: 0;
    }
    .arriba {
      top: 0;
      height: 12%;
      transform: scaleY(-1);
    }
    .cara {
      inset: calc(var(--alto-cara) / -2) 0 auto;
      height: var(--alto-cara);
      border-radius: 50%;
      background: radial-gradient(closest-side, var(--lado-claro), var(--borde) 88%);
      box-shadow:
        0 0 0 1.5px var(--borde),
        0 0 16px 3px color-mix(in srgb, var(--borde) 60%, transparent);
    }
    :host(.bloques) .pilar {
      --ancho: min(44cqw, 250px);
      --alto-cara: calc(var(--ancho) * 0.25);
      background:
        linear-gradient(
          color-mix(in srgb, var(--borde) 62%, transparent),
          transparent calc(var(--alto-cara) * 1.7)
        ),
        linear-gradient(90deg, var(--lado) 50%, var(--lado-oscuro) 50%);
    }
    /* resplandor que sale de la cara, detrás de ella */
    :host(.bloques) .pilar::before {
      content: '';
      position: absolute;
      inset: calc(var(--alto-cara) * -1.5) -22% auto;
      height: calc(var(--alto-cara) * 3);
      background: radial-gradient(
        closest-side,
        color-mix(in srgb, var(--borde) 55%, transparent),
        transparent
      );
    }
    :host(.bloques) .cara {
      border-radius: 0;
      clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
      box-shadow: none;
      background:
        radial-gradient(22% 30% at 38% 42%, rgb(255 255 255 / 0.5), transparent),
        radial-gradient(
          18% 26% at 63% 58%,
          color-mix(in srgb, var(--lado) 42%, transparent),
          transparent
        ),
        radial-gradient(
          14% 20% at 52% 30%,
          color-mix(in srgb, var(--lado) 30%, transparent),
          transparent
        ),
        radial-gradient(
          closest-side,
          color-mix(in srgb, var(--borde) 78%, var(--lado-claro)),
          var(--borde)
        );
    }

    /* ---------- Aro de luz ---------- */
    .aro {
      --ancho: min(90cqw, 560px);
      left: calc(50% - var(--ancho) / 2);
      top: calc(var(--medio) + 2% - var(--piso, 0px) * 0.4 - var(--ancho) * 0.16);
      width: var(--ancho);
      height: calc(var(--ancho) * 0.32);
      box-sizing: border-box;
      border: calc(var(--ancho) * 0.021) solid #fff;
      border-radius: 50%;
      box-shadow:
        0 0 14px 2px color-mix(in srgb, var(--borde) 75%, transparent),
        inset 0 0 14px 2px color-mix(in srgb, var(--borde) 75%, transparent);
      rotate: 19deg;
      /* la mitad de abajo pasa por detrás de la prenda y la de arriba por delante */
      --u: calc(
        50% - 0.7px
      ); /* solo el trazo se encima un pelo con la otra mitad; su resplandor no, o brillaría doble */
      clip-path: polygon(
        -40px 50%,
        0 50%,
        0 var(--u),
        2.1% var(--u),
        2.1% 50%,
        97.9% 50%,
        97.9% var(--u),
        100% var(--u),
        100% 50%,
        calc(100% + 40px) 50%,
        calc(100% + 40px) calc(100% + 40px),
        -40px calc(100% + 40px)
      );
    }
    :host(.frente) .aro {
      clip-path: inset(-40px -40px 50%);
    }

    /* ---------- Esferas doradas ---------- */
    i {
      width: 6.6cqw;
      max-width: 34px;
      aspect-ratio: 1;
      border-radius: 50%;
      background:
        radial-gradient(circle at 62% 64%, rgb(150 112 30 / 0.5), transparent 34%),
        radial-gradient(circle at 34% 30%, #fff6cf, #ecd183 34%, #b98f35 74%, #7d5c1c);
    }
    i:nth-of-type(1) {
      left: 68%;
      top: 15%;
    }
    i:nth-of-type(2) {
      left: 11%;
      top: 33%;
    }
    i:nth-of-type(3) {
      left: 82%;
      top: 62%;
      scale: 0.8;
    }
    i:nth-of-type(4) {
      left: 24%;
      top: 70%;
    }
    @media (prefers-reduced-motion: no-preference) {
      i,
      .aro {
        animation: 7s ease-in-out infinite paused;
      }
      i {
        animation-name: flotar-esfera;
      }
      i:nth-of-type(even) {
        animation-delay: -3.5s;
      }
      .aro {
        animation-name: brillar;
      }
      /* solo en las tarjetas a la vista (appLuzEstudio) */
      :host-context(.viva) :is(i, .aro) {
        animation-play-state: running;
      }
    }
    @keyframes flotar-esfera {
      50% {
        transform: translateY(-9px);
      }
    }
    @keyframes brillar {
      50% {
        opacity: 0.84;
      }
    }
  `,
})
export class EscenarioComponent {
  readonly forma = input<'cilindros' | 'bloques'>('cilindros');
  /** Solo la mitad del aro que pasa por delante de la prenda. */
  readonly frente = input(false);
}
