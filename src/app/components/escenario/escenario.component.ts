import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Luz de escenario dentro del arco, siempre detrás de la prenda: telón del color de la prenda (--tono), tres focos
 * blancos cálidos y difusos, una luz tenue que sigue al cursor (appLuzEstudio en el contenedor) y el piso iluminado.
 * La sombra de la prenda en el piso es `.shirt-shadow` (styles.scss). `--piso` sube el piso donde algo tape el fondo.
 * La sombra de la prenda sobre el telón es un drop-shadow en la tarjeta (`.foto`, catalogo.page.scss).
 */
@Component({
  selector: 'app-escenario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `<span class="focos"><i></i><i></i><i></i></span><span class="luz"><span class="luz-foco"></span></span><span class="piso"></span>`,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: linear-gradient(#1d1a22, #4a4452);
    }
    @supports (color: oklch(from red l c h)) {
      :host {
        /* El amarillo oscuro se vuelve oliva: cerca de ese matiz se corre hacia el ámbar */
        --telon: oklch(from var(--tono) 0.4 clamp(0.065, c, 0.125) calc(h - 42 * max(0, 1 - max(h - 102, 102 - h) / 32)));
        background:
          radial-gradient(75% 52% at 50% 40%, oklch(from var(--telon) 0.7 c h / 0.75), transparent),
          linear-gradient(transparent 78%, oklch(from var(--telon) 0.5 c h / 0.55)),
          radial-gradient(120% 95% at 50% 45%, var(--telon) 35%, oklch(from var(--telon) 0.2 calc(c * 0.75) h));
      }
    }
    span,
    i {
      position: absolute;
    }
    /* Los tres focos van en una sola capa: se desenfocan una vez y solo respira la opacidad */
    .focos {
      inset: -6% -10% 0;
      filter: blur(13px);
    }
    i {
      top: 0;
      left: 50%;
      width: 80%;
      height: 96%;
      margin-left: -40%;
      transform-origin: 50% 0;
      background: linear-gradient(rgb(255 246 230 / 0.7), rgb(255 240 214 / 0.26) 48%, transparent 92%);
      clip-path: polygon(44% 0, 56% 0, 88% 100%, 12% 100%);
    }
    i:first-child {
      left: 12%;
      transform: rotate(-21deg);
    }
    i:nth-child(2) {
      left: 88%;
      transform: rotate(21deg);
    }
    i:last-child {
      opacity: 0.6;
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
      background: radial-gradient(closest-side, rgb(255 244 224 / 0.19), rgb(255 244 224 / 0.12) 40%, rgb(255 244 224 / 0.04) 72%, transparent);
    }
    /* El charco es la misma tela del telón más iluminada, no blanco encima: con blanco se veía gris */
    .piso {
      inset: auto 2% var(--piso, 2%);
      height: 20%;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgb(255 246 230 / 0.6), rgb(255 246 230 / 0.36) 40%, rgb(255 246 230 / 0.12) 72%, transparent);
    }
    @supports (color: oklch(from red l c h)) {
      .piso {
        --claro: oklch(from var(--telon) 0.86 calc(c * 0.62) h);
        background: radial-gradient(
          closest-side,
          oklch(from var(--claro) l c h / 0.95),
          oklch(from var(--claro) l c h / 0.74) 34%,
          oklch(from var(--claro) l c h / 0.36) 62%,
          oklch(from var(--claro) l c h / 0.1) 84%,
          transparent
        );
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      .focos {
        animation: respirar 9s ease-in-out infinite paused;
      }
      /* solo en las tarjetas a la vista (appLuzEstudio) */
      :host-context(.viva) .focos {
        animation-play-state: running;
      }
    }
    @keyframes respirar {
      50% {
        opacity: 0.82;
      }
    }
  `,
})
export class EscenarioComponent {}
