import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Ilustración del carrito vacío: el carrito llega rodando y, una y otra vez, una playera hecha de pespunte baja hacia él
 * y se deshace antes de entrar. Solo anima transform y opacity.
 */
@Component({
  selector: 'app-carrito-vacio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 320 250" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <ellipse class="suelo" cx="164" cy="224" rx="104" ry="9" />
      <g class="playera">
        <path d="M140 22 120 31 104 58l17 9 8-10v45h62V57l8 10 17-9-16-27-20-9q-20 15-40 0z" />
        <path d="M140 22q20 22 40 0M160 37v17" />
      </g>
      <g class="carrito">
        <path class="canasta" d="M92 118h150l-17 62H109z" />
        <path class="rejilla" d="M129 118l7 62M167 118v62M205 118l-7 62M98 139h139M103 160h128" />
        <path class="marco" d="M58 98h22l27 96h116" />
        <g class="rueda"><circle cx="124" cy="212" r="11" /><path d="M124 204v16M116 212h16" /></g>
        <g class="rueda"><circle cx="208" cy="212" r="11" /><path d="M208 204v16M200 212h16" /></g>
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      width: min(100%, 320px);
    }
    svg {
      display: block;
      width: 100%;
      overflow: visible;
    }
    .suelo {
      fill: rgb(22 20 17 / 0.08);
    }
    .carrito {
      stroke: var(--pavo-profundo);
      stroke-width: 5;
    }
    .canasta {
      fill: rgb(var(--cielo-rgb) / 0.22);
    }
    .rejilla {
      stroke-width: 2;
      opacity: 0.45;
    }
    .rueda {
      fill: var(--papel);
      transform-box: fill-box;
      transform-origin: center;
    }
    .rueda path {
      stroke-width: 2.5;
    }
    .playera {
      stroke: var(--acento);
      stroke-width: 2.5;
      stroke-dasharray: 6 6;
      fill: rgb(255 255 255 / 0.55);
    }
    @media (prefers-reduced-motion: no-preference) {
      .carrito {
        animation: llegar 1.1s var(--ease-salida) backwards;
      }
      .rueda {
        animation: rodar 1.1s var(--ease-salida) backwards;
      }
      .suelo {
        animation: ver 0.6s ease 0.4s backwards;
      }
      .playera {
        animation: caer 5s ease-in-out 1s infinite backwards;
      }
    }
    @keyframes llegar {
      from {
        opacity: 0;
        transform: translateX(-120px);
      }
    }
    @keyframes rodar {
      from {
        transform: rotate(-600deg);
      }
    }
    @keyframes ver {
      from {
        opacity: 0;
      }
    }
    @keyframes caer {
      0% {
        opacity: 0;
        transform: translateY(-16px);
      }
      18%,
      52% {
        opacity: 1;
        transform: none;
      }
      35% {
        transform: translateY(-7px);
      }
      78%,
      100% {
        opacity: 0;
        transform: translateY(48px);
      }
    }
  `,
})
export class CarritoVacioComponent {}
