import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PrendaRecortadaComponent } from '../../components/prenda-recortada/prenda-recortada.component';
import { TercioInferiorComponent } from '../../components/motion/tercio-inferior.component';
import { ImantarDirective } from '../../directives/imantar.directive';
import { Producto } from '../../models/producto.model';
import { CatalogoService } from '../../services/catalogo.service';
import { ColorProducto } from '../../models/producto.model';
import { CORREO_SERVICIO, ClientesService, Cotizacion } from '../../services/clientes.service';

@Component({
  selector: 'app-producto',
  imports: [ReactiveFormsModule, RouterLink, PrendaRecortadaComponent, TercioInferiorComponent, ImantarDirective],
  template: `
    @if (producto(); as p) {
      <nav class="migas" aria-label="Ruta">
        <a routerLink="/">Catálogo</a>
        <span aria-hidden="true">/</span>
        <span>{{ p.nombre }}</span>
      </nav>

      <div class="detalle">
        <section class="galeria" aria-label="Imagen del producto">
          <div class="escena" (pointermove)="inclinar($event)" (pointerleave)="reiniciarInclinacion($event)">
            @if (p.recorte; as recorte) {
              <app-prenda-recortada
                [src]="recorte"
                [alt]="p.nombre"
                [color]="colorActivo(p.slug)?.hex ?? null"
                [capas]="p.capas ?? []"
                [variantes]="hexes()"
                [style.view-transition-name]="'prenda-' + p.slug"
              />
            }
            <app-tercio-inferior [titulo]="p.nombre" [detalle]="p.categoria + ' · ' + p.material" [dato]="p.tallas.length + ' tallas'" />

            <!-- Puntos de detalle sobre la prenda: se abren al pasar el cursor o al tocarlos -->
            <ul class="detalles-prenda" aria-label="Detalles de la prenda">
              <li style="--x: 50%; --y: 15%; --i: 0">
                <button type="button" class="punto-detalle"><span class="num">1</span><span class="globo">Cuello polo con botones</span></button>
              </li>
              <li style="--x: 63%; --y: 33%; --i: 1">
                <button type="button" class="punto-detalle"><span class="num">2</span><span class="globo">1 bordado incluido</span></button>
              </li>
              <li style="--x: 40%; --y: 60%; --i: 2">
                <button type="button" class="punto-detalle"><span class="num">3</span><span class="globo">{{ p.material }}</span></button>
              </li>
            </ul>
            <span class="vista-color" aria-live="polite">
              <span class="punto" [style.background]="colorActivo(p.slug)?.hex ?? null" [class.original]="!colorActivo(p.slug)" aria-hidden="true"></span>
              {{ colorActivo(p.slug)?.nombre ?? 'Color original' }}
            </span>
          </div>

          <ul class="ventajas">
            <li><strong>1 bordado</strong><span>incluido en cada playera</span></li>
            <li><strong>Vista real</strong><span>la tela se tiñe con su luz y pliegues</span></li>
            <li><strong>Copia por correo</strong><span>de tu cotización al instante</span></li>
          </ul>
        </section>

        <section class="info">
          <p class="marca">Uni + · {{ p.categoria }} · {{ p.genero }}</p>
          <h1 class="titulo">{{ p.nombre }}</h1>
          <p class="material">{{ p.material }}</p>
          <p class="descripcion">{{ p.descripcion }}</p>

          <fieldset class="grupo">
            <legend>Colores disponibles <span class="valor">{{ colorActivo(p.slug)?.nombre ?? 'Original' }}</span></legend>
            <ul class="colores">
              <li>
                <button
                  type="button"
                  class="color predeterminado"
                  [class.activo]="!colorActivo(p.slug)"
                  [attr.aria-pressed]="!colorActivo(p.slug)"
                  title="Volver al diseño original de la camisa"
                  (click)="restablecer()"
                >
                  <span class="punto original" aria-hidden="true"></span>
                  Predeterminado
                </button>
              </li>
              @for (c of p.colores; track c.nombre) {
                <li>
                  <button
                    type="button"
                    class="color"
                    [class.activo]="colorActivo(p.slug)?.nombre === c.nombre"
                    [attr.aria-pressed]="colorActivo(p.slug)?.nombre === c.nombre"
                    (click)="elegirColor(p.slug, c)"
                  >
                    <span class="punto" [style.background]="c.hex" aria-hidden="true"></span>
                    {{ c.nombre }}
                  </button>
                </li>
              }
            </ul>
          </fieldset>

          <form class="formulario" [formGroup]="form" (ngSubmit)="solicitar()" novalidate>
            <fieldset class="grupo">
              <legend>Talla <span class="valor">{{ form.controls.talla.value || 'elige una' }}</span></legend>
              @if (numericas(p).length) {
                <div class="tallas" role="radiogroup" aria-label="Talla de hombre">
                  @for (t of numericas(p); track t) {
                    <label class="talla">
                      <input type="radio" formControlName="talla" [value]="t" />
                      <span>{{ t }}</span>
                    </label>
                  }
                </div>
              }
              @if (letras(p).length) {
                <div class="tallas" role="radiogroup" aria-label="Talla de mujer">
                  @for (t of letras(p); track t) {
                    <label class="talla">
                      <input type="radio" formControlName="talla" [value]="t" />
                      <span>{{ t }}</span>
                    </label>
                  }
                </div>
              }
              @if (error(form.controls.talla)) {
                <p class="error">Elige una talla.</p>
              }
            </fieldset>

            <div class="campos">
              <label class="campo">
                <span>Nombre completo</span>
                <input formControlName="nombre" autocomplete="name" />
                @if (error(form.controls.nombre)) {
                  <small class="error">Escribe tu nombre (mínimo 3 letras).</small>
                }
              </label>

              <label class="campo">
                <span>Correo</span>
                <input type="email" formControlName="correo" autocomplete="email" />
                @if (error(form.controls.correo)) {
                  <small class="error">Escribe un correo válido.</small>
                }
              </label>

              <label class="campo">
                <span>Dirección de envío</span>
                <textarea formControlName="direccion" rows="2" autocomplete="street-address"></textarea>
                @if (error(form.controls.direccion)) {
                  <small class="error">La dirección debe tener al menos 8 caracteres.</small>
                }
              </label>
            </div>

            <button type="submit" class="boton principal ancho" appImantar [disabled]="enviando()">
              {{ enviando() ? 'Enviando cotización…' : 'Cotizar' }}
            </button>
          </form>

          @if (confirmada(); as c) {
            <div class="confirmacion" role="status">
              <p class="kicker">Cotización {{ c.id }}</p>
              <h2>Listo, {{ c.cliente.nombre }}. Tu solicitud está en camino.</h2>
              <p>{{ c.producto }} · talla {{ c.talla }}</p>
              <p class="nota">Enviamos una copia a {{ c.copiaA }}.</p>
            </div>
          }

          <section class="detalles" aria-labelledby="detalles-titulo">
            <h2 id="detalles-titulo">Detalles del producto</h2>
            <dl>
              <dt>Material</dt>
              <dd>{{ p.material }}</dd>
              <dt>Tipo</dt>
              <dd>{{ p.corte === 'polo' ? 'Playera polo' : p.corte }}</dd>
              <dt>Corte</dt>
              <dd>{{ p.genero }}</dd>
              <dt>Tallas</dt>
              <dd>{{ p.genero === 'Hombre' ? '28 a 48' : 'XCH a XXXG' }}</dd>
              <dt>Bordado</dt>
              <dd>1 incluido</dd>
            </dl>
          </section>
        </section>
      </div>

      <section class="otros" aria-labelledby="otros-titulo">
        <div class="otros-cabecera">
          <h2 id="otros-titulo">Otros modelos de {{ p.genero.toLowerCase() }}</h2>
          <a routerLink="/" fragment="modelos">Ver todo el catálogo →</a>
        </div>
        <ul>
          @for (o of otros(); track o.slug) {
            <li>
              <a [routerLink]="['/producto', o.slug]">
                <span class="otro-foto"><img [src]="o.recorte ?? o.foto" [alt]="o.nombre" loading="lazy" /></span>
                <span class="otro-nombre">{{ o.nombre }}</span>
                <span class="otro-material">{{ o.material }}</span>
              </a>
            </li>
          }
        </ul>
      </section>

      <dialog #aviso class="aviso" aria-labelledby="aviso-titulo">
        <div class="aviso-cuerpo">
          <h2 id="aviso-titulo">Antes de cotizar</h2>
          <p>
            Enviaremos tu solicitud de <strong>{{ p.nombre }}</strong>, talla
            <strong>{{ form.controls.talla.value }}</strong>, con tu nombre, correo y dirección.
          </p>
          <p class="nota">
            Se enviará una copia a nuestro equipo de servicio ({{ servicio }}). Revisa que tus datos estén bien.
          </p>
          <div class="acciones">
            <button type="button" class="boton secundario" (click)="cerrarAviso()">Revisar</button>
            <button type="button" class="boton principal" (click)="confirmar(p)">Acepto y cotizar</button>
          </div>
        </div>
      </dialog>
    } @else {
      <p class="vacio">No encontramos esa prenda. <a routerLink="/">Volver al catálogo</a></p>
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: 1400px;
      margin: 0 auto;
      padding: 1.5rem clamp(1.25rem, 5vw, 4rem) 6rem;
    }

    .migas {
      display: flex;
      gap: 0.5rem;
      font-size: 0.88rem;
      color: var(--tinta-3);
      margin-bottom: 1.5rem;
    }
    .migas a {
      color: var(--tinta-2);
      text-decoration: none;
      border-bottom: 1px solid transparent;
      transition: border-color 0.2s;
    }
    .migas a:hover {
      border-color: currentColor;
    }

    .detalle {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      gap: clamp(2rem, 4vw, 4rem);
      align-items: start;
    }
    @media (max-width: 860px) {
      .detalle {
        grid-template-columns: 1fr;
      }
    }

    /* Galería estilo tienda: miniaturas a la izquierda, imagen grande a la derecha */
    .galeria {
      position: sticky;
      top: 6rem;
    }
    .escena {
      position: relative;
      border-radius: 24px;
      min-height: 420px;
      display: grid;
      place-items: center;
      background: radial-gradient(circle at 50% 32%, var(--tarjeta) 0%, var(--losa) 62%, var(--losa-2) 100%);
      overflow: hidden;
    }
    /* Sin inclinación 3D: la prenda se queda quieta y una luz suave sigue al cursor */
    .escena::before {
      content: '';
      position: absolute;
      inset: 0;
      background: radial-gradient(
        420px circle at calc((var(--rx, 0) + 0.5) * 100%) calc((var(--ry, 0) + 0.5) * 100%),
        rgb(255 255 255 / 0.5),
        transparent 70%
      );
      opacity: 0;
      transition: opacity 0.4s ease;
      pointer-events: none;
    }
    @media (hover: hover) and (pointer: fine) {
      .escena:hover::before {
        opacity: 1;
      }
    }
    /* Pespunte alrededor de la escena: el mismo lenguaje de costura del catálogo */
    .escena::after {
      content: '';
      position: absolute;
      inset: 12px;
      border: 1.5px dashed rgb(22 20 17 / 0.14);
      border-radius: 16px;
      pointer-events: none;
    }
    .escena app-prenda-recortada {
      position: relative;
      z-index: 1;
      width: min(100%, 520px);
    }
    /* Puntos de detalle: aparecen en cascada después de la prenda y laten con un anillo suave */
    .detalles-prenda {
      list-style: none;
      position: absolute;
      inset: 0;
      z-index: 3;
      margin: 0;
      padding: 0;
      pointer-events: none;
    }
    .detalles-prenda li {
      position: absolute;
      left: var(--x);
      top: var(--y);
      translate: -50% -50%;
      animation: punto-entra 0.5s var(--ease) backwards;
      animation-delay: calc(0.45s + var(--i) * 90ms);
    }
    .punto-detalle {
      position: relative;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border: 0;
      background: transparent;
      cursor: pointer;
      pointer-events: auto;
    }
    .num {
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: var(--tarjeta);
      color: var(--tinta);
      font: 500 0.72rem var(--mono);
      box-shadow: 0 4px 14px rgb(22 20 17 / 0.22);
      transition: transform 0.2s var(--ease);
    }
    .num::after {
      content: '';
      position: absolute;
      inset: 9px;
      border-radius: 50%;
      border: 1.5px solid var(--tarjeta);
      animation: latido 2.6s ease-out infinite;
      animation-delay: calc(var(--i) * 0.4s);
      pointer-events: none;
    }
    .punto-detalle:active .num {
      transform: scale(0.9);
    }
    .globo {
      position: absolute;
      left: 50%;
      bottom: calc(100% + 2px);
      translate: -50% 0;
      padding: 0.45rem 0.75rem;
      border-radius: 10px;
      background: var(--tinta);
      color: var(--papel);
      font: 500 0.8rem/1.2 var(--sans);
      white-space: nowrap;
      opacity: 0;
      transform: translateY(4px) scale(0.97);
      transform-origin: 50% 100%;
      transition:
        opacity 0.18s ease,
        transform 0.2s var(--ease);
      pointer-events: none;
    }
    .punto-detalle:focus .globo,
    .punto-detalle:focus-visible .globo {
      opacity: 1;
      transform: none;
    }
    @media (hover: hover) and (pointer: fine) {
      .punto-detalle:hover .globo {
        opacity: 1;
        transform: none;
      }
      .punto-detalle:hover .num {
        transform: scale(1.1);
      }
    }
    .punto-detalle:focus-visible {
      outline: none;
    }
    .punto-detalle:focus-visible .num {
      outline: 2px solid var(--acento);
      outline-offset: 3px;
    }
    @keyframes punto-entra {
      from {
        opacity: 0;
        scale: 0.8;
      }
    }
    @keyframes latido {
      0% {
        transform: scale(1);
        opacity: 0.8;
      }
      70%,
      100% {
        transform: scale(2.2);
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .num::after {
        display: none;
      }
    }

    .escena app-tercio-inferior {
      position: absolute;
      left: 1rem;
      right: 1rem;
      bottom: 1rem;
      z-index: 2;
    }

    .info {
      display: grid;
      gap: 1.25rem;
    }
    .marca {
      margin: 0;
      font-family: var(--mono);
      font-size: 0.72rem;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--acento);
      font-weight: 500;
    }
    .titulo {
      font-family: var(--serif);
      font-weight: 360;
      font-size: clamp(2.2rem, 4vw, 3.2rem);
      line-height: 1.05;
      letter-spacing: -0.02em;
      margin: 0;
      animation: subir 0.45s var(--ease) both;
    }
    .material {
      margin: 0;
      color: var(--tinta-2);
      font-weight: 600;
    }
    .descripcion {
      margin: 0;
      color: var(--tinta-2);
      max-width: 56ch;
    }

    .grupo {
      border: 0;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 0.65rem;
    }
    legend {
      font-size: 0.95rem;
      font-weight: 600;
      color: var(--tinta);
      padding: 0;
      margin-bottom: 0.4rem;
    }
    .valor {
      font-weight: 500;
      color: var(--tinta-2);
      margin-left: 0.3rem;
    }

    /* Colores: al elegir uno, la vista previa muestra la playera en esa variante */
    .colores {
      list-style: none;
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
      padding: 0;
      margin: 0;
    }
    .color {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      min-height: 44px;
      padding: 0.4rem 0.95rem 0.4rem 0.5rem;
      border: 1px solid var(--linea);
      border-radius: 999px;
      background: var(--tarjeta);
      font: inherit;
      font-size: 0.88rem;
      color: var(--tinta-2);
      cursor: pointer;
      transition:
        border-color 0.2s ease,
        background-color 0.2s ease,
        transform 160ms var(--ease);
    }
    .color:active {
      transform: scale(0.96);
    }
    @media (hover: hover) and (pointer: fine) {
      .color:hover {
        border-color: var(--tinta-3);
      }
    }
    .color .punto {
      transition: transform 0.3s var(--ease);
    }
    /* Muestra del botón Predeterminado: un círculo partido que sugiere "los colores de fábrica" */
    .punto.original {
      background: conic-gradient(var(--tinta) 0 50%, var(--tarjeta) 0 100%);
    }
    .color.activo .punto {
      transform: scale(1.12);
    }
    .color.activo {
      border-color: var(--tinta);
      background: var(--papel-2);
      color: var(--tinta);
    }
    .color:focus-visible {
      outline: 2px solid var(--acento);
      outline-offset: 2px;
    }
    .punto {
      display: inline-block;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 1px solid rgb(22 19 15 / 0.2);
    }

    .formulario {
      display: grid;
      gap: 1.5rem;
      padding-top: 1rem;
      border-top: 1px solid var(--linea);
    }
    .tallas {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .talla {
      position: relative;
      cursor: pointer;
    }
    /* El radio queda oculto y sin eventos: la etiqueta recibe el clic y acciona el radio */
    .talla input {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
      margin: 0;
    }
    .talla span {
      display: grid;
      place-items: center;
      min-width: 3.4rem;
      height: 2.7rem;
      padding: 0 0.9rem;
      border-radius: 12px;
      border: 1px solid var(--linea);
      background: var(--tarjeta);
      font-family: var(--mono);
      font-weight: 500;
      font-size: 0.88rem;
      font-variant-numeric: tabular-nums;
      transition:
        background-color 0.2s ease,
        color 0.2s ease,
        border-color 0.2s ease,
        transform 160ms var(--ease);
    }
    .talla:active span {
      transform: scale(0.95);
    }
    @media (hover: hover) and (pointer: fine) {
      .talla:hover span {
        border-color: var(--tinta);
      }
    }
    .talla input:checked + span {
      background: var(--tinta);
      border-color: var(--tinta);
      color: var(--papel);
    }
    .talla input:focus-visible + span {
      outline: 2px solid var(--acento);
      outline-offset: 3px;
    }
    .campos {
      display: grid;
      gap: 1rem;
    }
    .campo small {
      font-weight: 500;
    }
    .ancho {
      width: 100%;
      padding: 1.05rem 1.75rem;
      font-size: 1rem;
      white-space: nowrap;
    }

    /* Color que se está viendo, sobre la escena */
    .vista-color {
      position: absolute;
      top: 1rem;
      left: 1rem;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.4rem 0.85rem 0.4rem 0.5rem;
      border-radius: 999px;
      background: rgb(250 247 242 / 0.85);
      backdrop-filter: blur(8px);
      box-shadow: 0 1px 0 var(--linea);
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--tinta-2);
    }
    .vista-color .punto {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.15);
    }
    .vista-color .punto.original {
      background: conic-gradient(var(--tinta) 0 50%, var(--tarjeta) 0);
    }

    .ventajas {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.75rem;
      padding: 0;
      margin: 1rem 0 0;
    }
    .ventajas li {
      display: grid;
      gap: 0.2rem;
      padding: 0.9rem 1rem;
      border: 1px solid var(--linea);
      border-radius: 14px;
      background: var(--tarjeta);
      font-size: 0.8rem;
      color: var(--tinta-3);
    }
    .ventajas strong {
      font-family: var(--serif);
      font-weight: 400;
      font-size: 1.2rem;
      color: var(--tinta);
    }
    /* En móvil, fila compacta: no empuja el título y los colores fuera de la pantalla */
    @media (max-width: 520px) {
      .ventajas {
        gap: 0.4rem;
      }
      .ventajas li {
        padding: 0.6rem 0.65rem;
        font-size: 0.68rem;
        line-height: 1.3;
      }
      .ventajas strong {
        font-size: 1rem;
      }
    }

    /* ---------- Otros modelos ---------- */
    .otros {
      margin-top: clamp(3.5rem, 7vw, 6rem);
      padding-top: 2rem;
      border-top: 1px solid var(--linea);
    }
    .otros-cabecera {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .otros h2 {
      font-size: clamp(1.8rem, 3vw, 2.6rem);
    }
    .otros-cabecera a {
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--tinta);
    }
    .otros ul {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1.25rem;
      padding: 0;
      margin: 0;
    }
    @media (max-width: 860px) {
      .otros ul {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    .otros li a {
      display: grid;
      gap: 0.35rem;
      text-decoration: none;
      color: var(--tinta);
    }
    .otro-foto {
      display: grid;
      place-items: center;
      aspect-ratio: 4 / 5;
      padding: 12%;
      border-radius: var(--radio);
      background: radial-gradient(circle at 50% 35%, var(--tarjeta) 0%, var(--losa) 75%);
      overflow: hidden;
    }
    .otro-foto img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      transition: transform 0.5s var(--ease);
    }
    @media (hover: hover) {
      .otros li a:hover .otro-foto img {
        transform: translateY(-4px) scale(1.03);
      }
    }
    .otro-nombre {
      margin-top: 0.4rem;
      font-family: var(--serif);
      font-size: 1.3rem;
    }
    .otro-material {
      font-family: var(--mono);
      font-size: 0.7rem;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--tinta-3);
    }

    .error {
      color: #a33a1c;
      font-size: 0.82rem;
      margin: 0.3rem 0 0;
      animation: subir 0.4s var(--ease) both;
    }

    .confirmacion {
      border-radius: var(--radio);
      background: var(--bosque);
      color: var(--papel);
      padding: 1.75rem;
      animation: subir 0.6s var(--ease) both;
    }
    .confirmacion .kicker {
      color: #e7a58a;
    }
    .confirmacion h2 {
      font-size: 1.9rem;
      margin: 0.4rem 0 0.6rem;
    }
    .confirmacion p {
      margin: 0.25rem 0;
    }
    .nota {
      font-size: 0.88rem;
      color: var(--tinta-3);
    }
    .confirmacion .nota {
      color: #cfd9d3;
    }

    .detalles {
      border-top: 1px solid var(--linea);
      padding-top: 1.25rem;
    }
    .detalles h2 {
      font-size: 1.4rem;
      margin: 0 0 0.75rem;
    }
    .detalles dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 0.5rem 1.5rem;
      margin: 0;
    }
    .detalles dt {
      font-weight: 600;
      color: var(--tinta-2);
    }
    .detalles dd {
      margin: 0;
      color: var(--tinta-2);
    }

    .aviso {
      border: 0;
      border-radius: 24px;
      padding: 0;
      max-width: min(92vw, 480px);
      background: #fbf8f2;
      color: var(--tinta);
      box-shadow: 0 40px 80px rgb(22 19 15 / 0.3);
      animation: aparecer 0.28s var(--ease);
    }
    .aviso::backdrop {
      background: rgb(22 19 15 / 0.45);
      backdrop-filter: blur(4px);
    }
    .aviso-cuerpo {
      padding: 2rem;
      display: grid;
      gap: 1rem;
    }
    .aviso-cuerpo h2 {
      font-size: 2rem;
      margin: 0;
    }
    .aviso-cuerpo p {
      margin: 0;
    }
    .acciones {
      display: flex;
      gap: 0.75rem;
      justify-content: flex-end;
      flex-wrap: wrap;
      margin-top: 0.5rem;
    }
    @keyframes aparecer {
      from {
        opacity: 0;
        transform: translateY(16px) scale(0.98);
      }
    }
    .vacio {
      padding: 4rem 0;
      text-align: center;
    }
  `,
})
export class ProductoPage {
  readonly slug = input.required<string>();

  private readonly catalogo = inject(CatalogoService);
  private readonly clientes = inject(ClientesService);
  private readonly fb = inject(FormBuilder);
  private readonly aviso = viewChild<ElementRef<HTMLDialogElement>>('aviso');

  protected readonly servicio = CORREO_SERVICIO;
  protected readonly producto = computed(() => this.catalogo.porSlug(this.slug()));
  /** Colores de la prenda, para precargar todas sus variantes. */
  protected readonly hexes = computed(() => this.producto()?.colores.map((c) => c.hex) ?? []);
  /** Cuatro modelos más del mismo corte, empezando por los que siguen a este en el catálogo. */
  protected readonly otros = computed(() => {
    const p = this.producto();
    if (!p) return [];
    const mismos = this.catalogo.productos.filter((o) => o.genero === p.genero);
    const i = mismos.indexOf(p);
    return [...mismos.slice(i + 1), ...mismos.slice(0, i)].slice(0, 4);
  });
  protected readonly intentado = signal(false);
  protected readonly enviando = signal(false);
  /** Variante elegida y a qué producto pertenece, para no arrastrarla a otra prenda. */
  private readonly variante = signal<{ slug: string; color: ColorProducto } | null>(null);

  protected colorActivo(slug: string): ColorProducto | null {
    const v = this.variante();
    return v && v.slug === slug ? v.color : null;
  }

  /** Vuelve a la prenda original si se pulsa el color ya elegido. */
  protected elegirColor(slug: string, color: ColorProducto): void {
    const actual = this.colorActivo(slug);
    this.variante.set(actual?.nombre === color.nombre ? null : { slug, color });
  }
  /** Vuelve a la foto original de la camisa (su diseño y colores de fábrica). */
  protected restablecer(): void {
    this.variante.set(null);
  }
  protected readonly confirmada = signal<Cotizacion | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    talla: ['', Validators.required],
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    correo: ['', [Validators.required, Validators.email]],
    direccion: ['', [Validators.required, Validators.minLength(8)]],
  });

  /** Tallas numéricas (28–48) y por letra (CH, M, G…) en filas separadas. */
  protected numericas(p: Producto): string[] {
    return p.tallas.filter((t) => /^\d+$/.test(t));
  }

  protected letras(p: Producto): string[] {
    return p.tallas.filter((t) => !/^\d+$/.test(t));
  }

  protected error(control: AbstractControl): boolean {
    return control.invalid && this.intentado();
  }

  protected solicitar(): void {
    this.intentado.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.aviso()?.nativeElement.showModal();
  }

  /** Inclina la imagen principal hacia el cursor y ubica el foco de luz. */
  protected inclinar(evento: PointerEvent): void {
    const el = evento.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const x = (evento.clientX - r.left) / r.width;
    const y = (evento.clientY - r.top) / r.height;
    el.style.setProperty('--rx', (x - 0.5).toFixed(3));
    el.style.setProperty('--ry', (y - 0.5).toFixed(3));
  }

  protected reiniciarInclinacion(evento: PointerEvent): void {
    const el = evento.currentTarget as HTMLElement;
    el.style.setProperty('--rx', '0');
    el.style.setProperty('--ry', '0');
  }

  protected cerrarAviso(): void {
    this.aviso()?.nativeElement.close();
  }

  protected async confirmar(p: Producto): Promise<void> {
    this.cerrarAviso();
    const datos = this.form.getRawValue();
    this.enviando.set(true);
    const cotizacion = await this.clientes.cotizar({
      producto: p.nombre,
      color: 'Original',
      talla: datos.talla,
      cliente: { nombre: datos.nombre, correo: datos.correo, direccion: datos.direccion },
    });
    this.enviando.set(false);
    this.confirmada.set(cotizacion);
  }
}
