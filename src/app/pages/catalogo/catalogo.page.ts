import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { PrendaRecortadaComponent } from '../../components/prenda-recortada/prenda-recortada.component';
import { EscribirComponent } from '../../components/motion/escribir.component';
import { CineticaComponent } from '../../components/motion/cinetica.component';
import { ContadorComponent } from '../../components/motion/contador.component';
import { TercioInferiorComponent } from '../../components/motion/tercio-inferior.component';
import { SolComponent } from '../../components/motion/sol.component';
import { RouterLink } from '@angular/router';
import { ColorProducto, Producto } from '../../models/producto.model';
import { CatalogoService } from '../../services/catalogo.service';
import { valor } from '../../utils/texto';
import { reducirMovimiento } from '../../utils/movimiento';

@Component({
  selector: 'app-catalogo',
  imports: [
    RouterLink,
    PrendaRecortadaComponent,
    EscribirComponent,
    CineticaComponent,
    ContadorComponent,
    TercioInferiorComponent,
    SolComponent,
  ],
  template: `
    <section class="hero">
      <div class="hero-texto">
        <p class="kicker reveal" style="--i: 0">Catálogo Uni + 2024 · Playeras polo</p>
        <h1 class="titular">
          <app-escribir [texto]="titular" [velocidad]="42" [retraso]="350" />
        </h1>
        <p class="lead reveal" style="--i: 2">
          Elige modelo, prueba sus colores y cotiza. Tallas de la 28 a la XXXG en cada modelo.
        </p>
        <div class="acciones reveal" style="--i: 3">
          <a class="boton principal" routerLink="/" fragment="modelos">Ver los {{ modelos }} modelos</a>
          <a class="boton secundario" routerLink="/" fragment="como-cotizar">Cómo cotizar</a>
        </div>
        <ul class="garantias reveal" style="--i: 4">
          <li>1 bordado incluido</li>
          <li>Hombre 28–48 · Mujer XCH–XXXG</li>
          <li>Copia de tu cotización por correo</li>
        </ul>

      </div>

      <div class="hero-escena">
        <a class="destacado" [routerLink]="['/producto', destacado().slug]" [attr.aria-label]="'Ver ' + destacado().nombre">
          <!-- Fuera del bucle: el sol no se recrea al rotar la prenda, así sus rayos no saltan -->
          <app-sol />
          <span class="parche" aria-hidden="true"><span class="parche-num">1</span><span>bordado</span><span>incluido</span></span>
          @for (p of [destacado()]; track p.slug) {
            @if (p.recorte; as recorte) {
              <app-prenda-recortada [src]="recorte" [class.oculto]="ocultando()" />
              <app-tercio-inferior [titulo]="p.nombre" [detalle]="p.material" [dato]="p.colores.length + ' colores'" [class.oculto]="ocultando()" />
            }
          }
        </a>
      </div>
    </section>

    <section class="banda" aria-label="Cifras del catálogo">
      <div class="cifras">
        <div class="cifra">
          <app-contador class="neon" [valor]="modelos" />
          <p>modelos de polo</p>
        </div>
        <div class="cifra">
          <app-contador class="neon" [valor]="tallas" />
          <p>tallas, de la 28 a la XXXG</p>
        </div>
        <div class="cifra">
          <app-contador class="neon" [valor]="colores" />
          <p>colores disponibles</p>
        </div>
        <div class="cifra">
          <app-contador class="neon" [valor]="1" />
          <p>bordado incluido</p>
        </div>
      </div>
      <p class="manifiesto">Hecho para <span class="neon">durar</span>.</p>
    </section>

    <section class="materiales" id="materiales" aria-labelledby="materiales-titulo">
      <p class="etiqueta-seccion">01 — Materiales</p>
      <h2 id="materiales-titulo" class="visualmente-oculto">Materiales</h2>
      <p class="kinetica">
        <span class="previo">Hecho con</span>
        <app-cinetica [palabras]="palabrasMateriales" />
      </p>
      <div class="telas">
        @for (t of telas; track t.nombre) {
          <article class="tela">
            <header>
              <h3>{{ t.nombre }}</h3>
              <span class="tela-conteo">{{ t.modelos.length }} {{ t.modelos.length === 1 ? 'modelo' : 'modelos' }}</span>
            </header>
            <p>{{ t.texto }}</p>
            <dl>
              <div><dt>Composición</dt><dd>50% poliéster · 50% algodón</dd></div>
              <div><dt>Ideal para</dt><dd>{{ t.uso }}</dd></div>
            </dl>
            <ul class="tela-modelos" [attr.aria-label]="'Modelos en ' + t.nombre">
              @for (p of t.modelos; track p.slug) {
                <li><a [routerLink]="['/producto', p.slug]">{{ p.nombre.replace('Playera Polo ', '') }}</a></li>
              }
            </ul>
          </article>
        }
      </div>
    </section>

    <section class="pasos" id="como-cotizar" aria-labelledby="pasos-titulo">
      <p class="etiqueta-seccion">02 — Cómo cotizar</p>
      <h2 id="pasos-titulo" class="pasos-titulo">3 pasos, sin prisa.</h2>
      <ol class="lista-pasos">
        <li style="--i: 0">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path pathLength="1" d="M8 6 L3 9 L5 13 L7 12 L7 21 L17 21 L17 12 L19 13 L21 9 L16 6 Q12 9 8 6 Z" />
          </svg>
          <h3>Elige modelo y color</h3>
          <p>Mira la prenda y sus colores disponibles.</p>
        </li>
        <li style="--i: 1">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path pathLength="1" d="M3 17 L17 3 L21 7 L7 21 Z M7 13 L9 15 M10 10 L12 12 M13 7 L15 9" />
          </svg>
          <h3>Elige tu talla</h3>
          <p>Numérica de la 28 a la 48, o por letra de XCH a XXXG.</p>
        </li>
        <li style="--i: 2">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path pathLength="1" d="M3 6 H21 V18 H3 Z M3 6 L12 13 L21 6" />
          </svg>
          <h3>Cotiza en un clic</h3>
          <p>Te llega una copia de tu cotización y el equipo la revisa.</p>
        </li>
      </ol>
    </section>

    <div class="cinta" aria-hidden="true">
      <div class="cinta-pista">
        @for (m of materiales; track $index) {
          <span>{{ m }}</span>
        }
        @for (m of materiales; track $index) {
          <span>{{ m }}</span>
        }
      </div>
    </div>

    <section class="resultados" id="modelos" aria-live="polite">
      <div class="cabecera-resultados">
        <p class="etiqueta-seccion">03 — Modelos</p>
        <p class="conteo">
          {{ resultados().length }} {{ resultados().length === 1 ? 'prenda' : 'prendas' }}
        </p>
      </div>

      <div class="barra">
        <label class="buscador">
          <span class="visualmente-oculto">Buscar prendas</span>
          <input
            type="search"
            placeholder="Busca: camisa polo, lino, gabardina…"
            autocomplete="off"
            [value]="texto()"
            (input)="texto.set(valor($event))"
          />
        </label>

        <div class="filtros" role="group" aria-label="Filtrar por categoría">
          @for (c of categorias; track c) {
            <button
              type="button"
              class="chip"
              [class.activo]="categoria() === c"
              [attr.aria-pressed]="categoria() === c"
              (click)="categoria.set(c)"
            >
              {{ c }}
            </button>
          }
        </div>
      </div>

      @if (resultados().length > 0) {
        @for (g of grupos(); track g.genero) {
        <div class="grupo-genero" [attr.aria-labelledby]="'grupo-' + g.genero">
          <header class="grupo-cabecera">
            <h2 [id]="'grupo-' + g.genero">Playeras de {{ g.genero.toLowerCase() }}</h2>
            <span class="conteo">{{ g.prendas.length }} {{ g.prendas.length === 1 ? 'modelo' : 'modelos' }}</span>
          </header>
        <div class="rejilla">
          @for (p of g.prendas; track p.slug; let i = $index) {
            <article class="tarjeta" [style.--i]="i">
              <a
                class="vista"
                [routerLink]="['/producto', p.slug]"
                (pointermove)="foco($event)"
              >
                @if (p.recorte; as recorte) {
                  <app-prenda-recortada
                    class="foto"
                    [src]="recorte"
                    [alt]="p.nombre"
                    [color]="colorActivo(p.slug)?.hex ?? null"
                [capas]="p.capas ?? []"
                    [style.view-transition-name]="'prenda-' + p.slug"
                  />
                } @else {
                  <img
                    class="foto"
                    [src]="p.foto"
                    [alt]="p.nombre"
                    loading="lazy"
                    [style.view-transition-name]="'prenda-' + p.slug"
                  />
                }
                @if (p.etiqueta) {
                  <span class="etiqueta">{{ p.etiqueta }}</span>
                }
                <span class="genero" [class.mujer]="p.genero === 'Mujer'">{{ p.genero }}</span>
                <span class="sombra-suelo" aria-hidden="true"></span>
              </a>

              <div class="info">
                <p class="ficha">N.º {{ (i + 1).toString().padStart(2, '0') }} · Polo de {{ p.genero.toLowerCase() }}</p>
                <h3>{{ p.nombre }}</h3>
                <p class="material">{{ p.material }}</p>

                <div class="colores" role="group" [attr.aria-label]="'Colores de ' + p.nombre">
                  @if (p.recorte) {
                    <button
                      type="button"
                      class="selector-color"
                      [class.activo]="!colorActivo(p.slug)"
                      aria-label="Predeterminado"
                      [attr.aria-pressed]="!colorActivo(p.slug)"
                      title="Predeterminado: diseño original"
                      (click)="restablecer(p.slug)"
                    >
                      <span class="punto original" aria-hidden="true"></span>
                    </button>
                  }
                  @for (c of p.colores; track c.nombre) {
                    @if (p.recorte) {
                      <button
                        type="button"
                        class="selector-color"
                        [class.activo]="colorActivo(p.slug)?.nombre === c.nombre"
                        [attr.aria-label]="c.nombre"
                        [attr.aria-pressed]="colorActivo(p.slug)?.nombre === c.nombre"
                        [title]="c.nombre"
                        (click)="elegirColor(p.slug, c)"
                      >
                        <span class="punto" [style.background]="c.hex" aria-hidden="true"></span>
                      </button>
                    } @else {
                      <span class="punto" role="img" [style.background]="c.hex" [attr.aria-label]="c.nombre" [title]="c.nombre"></span>
                    }
                  }
                </div>
              </div>
            </article>
          }
        </div>
        </div>
        }
      } @else {
        <div class="vacio">
          <p>No encontramos prendas para “{{ texto() }}”.</p>
          <button type="button" class="boton secundario" (click)="limpiar()">Limpiar búsqueda</button>
        </div>
      }
    </section>

    <section class="faq" id="preguntas" aria-labelledby="faq-titulo">
      <div class="faq-intro">
        <p class="etiqueta-seccion">04 — Preguntas frecuentes</p>
        <h2 id="faq-titulo" class="pasos-titulo">Lo que todos preguntan.</h2>
        <p class="nota">Cada cotización llega también al equipo de servicio, que la revisa contigo.</p>
      </div>
      <div class="faq-lista">
        @for (f of preguntas; track f.p) {
          <details>
            <summary>{{ f.p }}</summary>
            <p>{{ f.r }}</p>
          </details>
        }
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }

    /* ---------- Hero ---------- */
    .hero {
      position: relative;
      max-width: 1400px;
      margin: 0 auto;
      padding: clamp(2.5rem, 6vw, 5rem) clamp(1.25rem, 5vw, 4rem) clamp(3rem, 6vw, 5rem);
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.9fr);
      gap: clamp(2rem, 5vw, 5rem);
      align-items: center;
    }
    .hero::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      background: radial-gradient(60% 50% at 80% 30%, rgb(196 83 45 / 0.12), transparent 70%);
      pointer-events: none;
    }
    @media (max-width: 900px) {
      .hero {
        grid-template-columns: 1fr;
      }
    }

    .kicker {
      font-family: var(--mono);
      font-size: 0.74rem;
      font-weight: 500;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--acento);
      margin: 0 0 1.5rem;
    }
    .titular {
      font-family: var(--serif);
      font-weight: 400;
      font-size: clamp(3rem, 7.2vw, 6.6rem);
      line-height: 0.96;
      letter-spacing: -0.03em;
      max-width: 11ch;
      margin: 0 0 1.75rem;
    }
    .lead {
      max-width: 44ch;
      font-size: 1.08rem;
      color: var(--tinta-2);
      margin: 0 0 2rem;
    }
    .acciones {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin: 0 0 2rem;
    }
    .acciones .boton {
      text-decoration: none;
    }
    .garantias {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 1.5rem;
      padding: 0;
      margin: 0;
      font-size: 0.88rem;
      color: var(--tinta-2);
    }
    /* Puntada en lugar de viñeta: el mismo lenguaje de costura del resto */
    .garantias li {
      display: flex;
      align-items: center;
      gap: 0.55rem;
    }
    .garantias li::before {
      content: '';
      width: 14px;
      border-top: 2px dashed var(--acento);
    }
    #modelos,
    #materiales,
    #como-cotizar,
    #preguntas {
      scroll-margin-top: 5.5rem; /* debajo de la cabecera fija */
    }

    .barra {
      display: grid;
      gap: 1rem;
    }
    /* Lupa dibujada en el propio campo: mismo trazo que los iconos de los pasos */
    .buscador input {
      font-size: 1.05rem;
      padding: 1.05rem 1.4rem 1.05rem 3.2rem;
      border-radius: 999px;
      background: var(--tarjeta)
        url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236f665a' stroke-width='1.8' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='6.5'/%3E%3Cpath d='M16 16l4.5 4.5'/%3E%3C/svg%3E")
        no-repeat 1.25rem 50% / 20px;
    }
    .filtros {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .chip {
      font: 500 0.86rem var(--sans);
      padding: 0.5rem 1.05rem;
      border-radius: 999px;
      border: 1px solid var(--linea);
      background: transparent;
      color: var(--tinta-2);
      cursor: pointer;
      transition:
        background 0.25s,
        color 0.25s,
        border-color 0.25s,
        transform 0.2s var(--ease);
    }
    .chip:hover {
      border-color: var(--tinta);
      color: var(--tinta);
    }
    .chip:active {
      transform: scale(0.96);
    }
    .chip.activo {
      background: var(--tinta);
      border-color: var(--tinta);
      color: var(--papel);
    }

    /* Prenda destacada con lower third que va rotando */
    .hero-escena {
      position: relative;
      width: 100%;
      max-width: 460px;
      justify-self: end;
      /* Entrada del catálogo: el cuadro se revela de abajo hacia arriba como una persiana.
         Solo 'backwards': al terminar se quita el recorte y vuelve la sombra del cuadro. */
      animation: revelar-escena 1.1s var(--ease-in-out) 0.2s backwards;
    }
    .hero-escena app-prenda-recortada {
      animation: prenda-entra 1s var(--ease) 0.75s backwards;
    }
    @keyframes revelar-escena {
      from {
        clip-path: inset(100% 0 0 0 round 28px);
      }
      to {
        clip-path: inset(0 0 0 0 round 28px);
      }
    }
    @media (max-width: 900px) {
      .hero-escena {
        justify-self: stretch;
        max-width: 520px;
      }
    }
    .destacado {
      position: relative;
      display: block;
      border-radius: 28px;
      overflow: hidden;
      color: inherit;
      text-decoration: none;
      box-shadow: 0 40px 80px -30px rgb(22 19 15 / 0.25);
    }
    /* El cuadro destacado: rayos de fondo recortados en su marco; la prenda queda encima */
    .destacado {
      /* Recorte explícito: los rayos giratorios nunca se salen del marco redondeado */
      clip-path: inset(0 round 28px);
      isolation: isolate;
      --prenda-fondo: transparent;
      /* La camisa del destacado queda fija: solo giran los rayos */
      --prenda-animacion: none;
      --tercio-entrada: none;
      --tercio-barra: none;
      background: var(--papel-2);
    }
    .destacado app-sol {
      position: absolute;
      inset: 0;
      z-index: 0;
      color: var(--acento);
    }
    .destacado app-prenda-recortada {
      position: relative;
      z-index: 1;
    }
    /* Cambio de prenda: la saliente se desenfoca y sube; la nueva cae desde arriba, enfocándose
       (el mismo desenfoque de entrada que usan las palabras cinéticas). Los rayos no cambian. */
    .destacado app-prenda-recortada,
    .destacado app-tercio-inferior {
      transition:
        opacity 0.7s var(--ease),
        filter 0.7s var(--ease),
        transform 0.7s var(--ease);
    }
    .destacado .oculto {
      opacity: 0;
      filter: blur(10px);
      transform: translateY(-18px) scale(0.985);
      transition:
        opacity 0.45s ease-in,
        filter 0.45s ease-in,
        transform 0.45s ease-in;
    }
    .destacado app-tercio-inferior {
      position: absolute;
      left: 1rem;
      right: 1rem;
      bottom: 1rem;
      z-index: 2;
    }

    /* ---------- Banda de cifras ---------- */
    .banda {
      background: var(--bosque);
      color: var(--papel);
      padding: clamp(3rem, 6vw, 5rem) clamp(1.25rem, 5vw, 4rem);
    }
    .cifras {
      max-width: 1400px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 2.5rem 2rem;
    }
    .cifra {
      padding-left: 1.25rem;
      border-left: 1.5px dashed rgb(243 239 232 / 0.22);
    }
    .cifra p {
      margin: 0.9rem 0 0;
      font-size: 0.95rem;
      color: rgb(243 239 232 / 0.62);
    }
    .manifiesto {
      max-width: 1400px;
      margin: 3.5rem auto 0;
      font-family: var(--serif);
      font-size: clamp(2rem, 4.2vw, 3.4rem);
      line-height: 1.05;
      color: var(--papel);
    }
    .manifiesto .neon {
      font-style: italic;
    }

    /* ---------- Materiales (cinético) ---------- */
    .materiales {
      max-width: 1400px;
      margin: 0 auto;
      padding: clamp(3.5rem, 7vw, 6rem) clamp(1.25rem, 5vw, 4rem) clamp(2rem, 4vw, 3rem);
    }
    .etiqueta-seccion {
      font-family: var(--mono);
      font-size: 0.74rem;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--tinta-3);
      margin: 0 0 1.5rem;
    }
    /* Subrayado en puntada bajo cada rótulo de sección */
    .etiqueta-seccion::after {
      content: '';
      display: block;
      width: 56px;
      margin-top: 0.65rem;
      border-top: 2px dashed var(--acento);
    }
    .kinetica {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0.4em 0.6em;
      font-family: var(--serif);
      font-size: clamp(2.2rem, 4.4vw, 3.6rem);
      line-height: 1;
      letter-spacing: -0.035em;
      min-height: 1.3em;
      margin: 0;
      padding-bottom: 0.18em;
    }
    .previo {
      font-family: var(--mono);
      font-size: 0.8rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--tinta-3);
      align-self: flex-start;
      margin-top: 1rem;
    }
    .nota {
      margin: 1.5rem 0 0;
      max-width: 52ch;
      color: var(--tinta-2);
    }

    /* Fichas de tela: lo que cambia entre piqué y dry fit, y qué modelos usan cada una */
    .telas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
      gap: 1.25rem;
      margin-top: clamp(1.75rem, 3vw, 2.5rem);
    }
    .tela {
      display: grid;
      align-content: start;
      gap: 1rem;
      padding: clamp(1.4rem, 2.5vw, 2rem);
      border: 1px solid var(--linea);
      border-radius: var(--radio);
      background: var(--tarjeta);
      box-shadow: var(--sombra-tarjeta);
    }
    .tela header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
    }
    .tela h3 {
      font-size: clamp(2rem, 3vw, 2.6rem);
    }
    .tela-conteo {
      font-family: var(--mono);
      font-size: 0.74rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--acento);
    }
    .tela > p {
      color: var(--tinta-2);
      max-width: 48ch;
    }
    .tela dl {
      display: grid;
      gap: 0.5rem;
      margin: 0;
      padding: 1rem 0;
      border-block: 1px dashed var(--linea);
      font-size: 0.9rem;
    }
    .tela dl div {
      display: grid;
      grid-template-columns: 8.5rem 1fr;
      gap: 1rem;
    }
    .tela dt {
      color: var(--tinta-3);
    }
    .tela dd {
      margin: 0;
      color: var(--tinta);
    }
    .tela-modelos {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      padding: 0;
      margin: 0;
    }
    .tela-modelos a {
      display: inline-block;
      padding: 0.35rem 0.8rem;
      border: 1px solid var(--linea);
      border-radius: 999px;
      font-size: 0.82rem;
      color: var(--tinta-2);
      text-decoration: none;
      transition:
        border-color 0.2s,
        color 0.2s;
    }
    .tela-modelos a:hover {
      border-color: var(--tinta);
      color: var(--tinta);
    }

    /* ---------- Preguntas frecuentes ---------- */
    .faq {
      max-width: 1400px;
      margin: 0 auto;
      padding: clamp(3rem, 6vw, 5rem) clamp(1.25rem, 5vw, 4rem);
      display: grid;
      grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
      gap: clamp(2rem, 5vw, 5rem);
      border-top: 1px solid var(--linea);
    }
    @media (max-width: 900px) {
      .faq {
        grid-template-columns: 1fr;
      }
    }
    .faq-lista {
      border-top: 1px solid var(--linea);
    }
    .faq details {
      border-bottom: 1px solid var(--linea);
    }
    .faq summary {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      padding: 1.25rem 0;
      font-size: 1.08rem;
      font-weight: 600;
      cursor: pointer;
      list-style: none;
    }
    .faq summary::-webkit-details-marker {
      display: none;
    }
    /* Más que gira a equis al abrir */
    .faq summary::after {
      content: '+';
      flex: none;
      display: grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      border: 1px solid var(--linea);
      border-radius: 50%;
      font-weight: 400;
      font-size: 1.2rem;
      transition: transform 0.3s var(--ease);
    }
    .faq details[open] summary::after {
      transform: rotate(45deg);
    }
    .faq summary:focus-visible {
      outline: 2px solid var(--acento);
      outline-offset: 4px;
      border-radius: 6px;
    }
    .faq details p {
      padding: 0 3rem 1.25rem 0;
      color: var(--tinta-2);
      max-width: 62ch;
    }

    /* ---------- Pasos con iconos animados ---------- */
    .pasos {
      max-width: 1400px;
      margin: 0 auto;
      padding: clamp(2rem, 4vw, 3rem) clamp(1.25rem, 5vw, 4rem) clamp(3.5rem, 6vw, 5rem);
    }
    .pasos-titulo {
      font-size: clamp(2.2rem, 4.4vw, 3.6rem);
      margin: 0;
    }
    .lista-pasos {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 2rem;
      padding: 0;
      margin: 2.5rem 0 0;
    }
    /* Pasos como tarjetas numeradas unidas por un conector (estilo Linear) */
    .lista-pasos {
      counter-reset: paso;
    }
    .lista-pasos li {
      counter-increment: paso;
      position: relative;
      display: grid;
      align-content: start;
      gap: 0.6rem;
      padding: 1.6rem 1.5rem 1.75rem;
      border: 1px solid var(--linea);
      border-radius: var(--radio);
      background: var(--tarjeta);
      transition:
        transform 0.35s var(--ease),
        box-shadow 0.35s var(--ease),
        border-color 0.35s ease;
    }
    .lista-pasos li::before {
      content: counter(paso, decimal-leading-zero);
      position: absolute;
      top: 1.4rem;
      right: 1.5rem;
      font-family: var(--mono);
      font-size: 0.72rem;
      letter-spacing: 0.1em;
      color: var(--tinta-3);
    }
    /* Conector entre tarjetas: una línea con punta que apunta al siguiente paso */
    .lista-pasos li:not(:last-child)::after {
      content: '';
      position: absolute;
      top: 50%;
      right: -2rem;
      width: 2rem;
      height: 1px;
      background: linear-gradient(90deg, var(--linea), var(--acento));
    }
    @media (max-width: 760px) {
      .lista-pasos li:not(:last-child)::after {
        display: none;
      }
    }
    @media (hover: hover) and (pointer: fine) {
      .lista-pasos li:hover {
        transform: translateY(-2px);
        border-color: rgb(22 20 17 / 0.22);
        box-shadow: var(--sombra-tarjeta);
      }
    }
    .lista-pasos svg {
      width: 46px;
      height: 46px;
      padding: 10px;
      border-radius: 12px;
      background: rgb(194 80 42 / 0.09);
      overflow: visible;
    }
    .lista-pasos path {
      fill: none;
      stroke: var(--acento);
      stroke-width: 1.6;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
      animation: dibujar 5s ease-in-out infinite;
      animation-delay: calc(var(--i) * 0.7s);
    }
    .lista-pasos h3 {
      font-size: 1.6rem;
      line-height: 1.1;
      margin-top: 0.4rem;
    }
    .lista-pasos p {
      margin: 0;
      color: var(--tinta-2);
      font-size: 0.95rem;
    }
    @keyframes dibujar {
      0% {
        stroke-dashoffset: 1;
      }
      40%,
      70% {
        stroke-dashoffset: 0;
      }
      100% {
        stroke-dashoffset: -1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .lista-pasos path {
        animation: none;
        stroke-dashoffset: 0;
      }
    }

    /* ---------- Cinta ---------- */
    /* Boletos en movimiento: cada material es un ticket con talón perforado que desfila */
    .cinta {
      overflow: hidden;
      background: var(--tinta);
      color: var(--tinta);
      padding: 1.4rem 0;
      counter-reset: boleto;
      position: relative;
    }
    /* Los boletos entran y salen fundiéndose en el mismo fondo oscuro */
    .cinta::before,
    .cinta::after {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      z-index: 1;
      width: 8%;
      pointer-events: none;
    }
    .cinta::before {
      left: 0;
      background: linear-gradient(90deg, var(--tinta), transparent);
    }
    .cinta::after {
      right: 0;
      background: linear-gradient(-90deg, var(--tinta), transparent);
    }
    .cinta-pista {
      display: flex;
      width: max-content;
      animation: cinta 42s linear infinite;
    }
    /* La cinta sigue su recorrido aunque el cursor pase por encima (sin pausa) */
    .cinta-pista span {
      counter-increment: boleto;
      display: inline-flex;
      align-items: center;
      gap: 1rem;
      margin-right: 1rem;
      padding: 0.7rem 1.4rem 0.7rem 0.9rem;
      border-radius: 10px;
      background: var(--tarjeta);
      font-family: var(--serif);
      font-style: italic;
      font-size: 1.35rem;
      line-height: 1;
      white-space: nowrap;
      /* Muescas a los lados: el recorte que hace que parezca un boleto */
      -webkit-mask:
        radial-gradient(circle 7px at 0 50%, #0000 97%, #000) left / 51% 100% no-repeat,
        radial-gradient(circle 7px at 100% 50%, #0000 97%, #000) right / 51% 100% no-repeat;
      mask:
        radial-gradient(circle 7px at 0 50%, #0000 97%, #000) left / 51% 100% no-repeat,
        radial-gradient(circle 7px at 100% 50%, #0000 97%, #000) right / 51% 100% no-repeat;
      transition: transform 0.3s var(--ease);
    }
    .cinta-pista span:nth-child(3n + 2) {
      background: var(--acento);
      color: var(--acento-ink);
    }
    .cinta-pista span:nth-child(3n) {
      background: var(--losa);
    }
    /* Talón: número de boleto en mono, separado por una línea perforada */
    .cinta-pista span::before {
      content: 'N.º ' counter(boleto, decimal-leading-zero);
      padding: 0.15rem 1rem 0.15rem 0.3rem;
      border-right: 1.5px dashed currentColor;
      font-family: var(--mono);
      font-style: normal;
      font-size: 0.62rem;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    @media (hover: hover) and (pointer: fine) {
      .cinta-pista span:hover {
        transform: translateY(-3px);
      }
    }
    @keyframes cinta {
      to {
        transform: translateX(-50%);
      }
    }

    /* ---------- Resultados ---------- */
    .resultados {
      max-width: 1400px;
      margin: 0 auto;
      padding: 3.5rem clamp(1.25rem, 5vw, 4rem) 6rem;
    }
    .cabecera-resultados {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0.5rem 1rem;
      margin-bottom: 2rem;
    }
    .cabecera-resultados .etiqueta-seccion {
      margin: 0;
    }
    .conteo {
      font-family: var(--mono);
      font-size: 0.8rem;
      color: var(--tinta-3);
      margin: 0;
    }

    .rejilla {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: clamp(1.25rem, 2.5vw, 2.25rem);
    }
    /* Entrada una sola vez al cargar, en cascada corta (50 ms entre tarjetas, tope de 8):
       nada queda a medio aparecer mientras se hace scroll */
    .tarjeta {
      display: flex;
      flex-direction: column;
      height: 100%;
      animation: subir 0.7s var(--ease) both;
      animation-delay: calc(min(var(--i, 0), 8) * 50ms);
    }

    /* Cada prenda se apoya en una losa cálida (estilo camisería), con luz que sigue al cursor */
    .vista {
      --prenda-fondo: transparent;
      position: relative;
      display: flex;
      flex-direction: column;
      flex: 1;
      padding: 1.25rem 1rem 0.5rem;
      border-radius: var(--radio);
      overflow: hidden;
      isolation: isolate;
      text-decoration: none;
      background: var(--losa);
      transition:
        transform 0.35s var(--ease),
        box-shadow 0.35s var(--ease),
        background-color 0.35s ease;
    }
    .vista::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      background: radial-gradient(260px circle at var(--mx, 50%) var(--my, 30%), rgb(255 255 255 / 0.55), transparent 70%);
      opacity: 0;
      transition: opacity 0.35s ease;
    }
    /* La prenda aparece un instante después de su losa: sube 14 px y se asienta.
       Se anima 'translate' (no 'transform') para no pisar el zoom del hover. */
    .vista .foto {
      display: block;
      transition: transform 0.6s var(--ease);
      animation: prenda-entra 0.9s var(--ease) backwards;
      animation-delay: calc(min(var(--i, 0), 8) * 50ms + 140ms);
    }
    img.foto {
      width: 100%;
      height: auto;
    }
    .vista:active {
      transform: scale(0.985);
    }
    @media (hover: hover) and (pointer: fine) {
      .tarjeta:hover .vista {
        transform: translateY(-2px);
        box-shadow: var(--sombra-tarjeta);
        background-color: var(--losa-2);
      }
      .tarjeta:hover .vista::before {
        opacity: 1;
      }
      .tarjeta:hover .foto {
        transform: scale(1.03);
      }
    }
    .vista:focus-visible {
      outline: 2px solid var(--acento);
      outline-offset: 3px;
    }
    /* ---------- Lenguaje de taller: costura, etiquetas cosidas y colgantes ---------- */
    /* Costura punteada dentro de la losa, como el pespunte de una prenda; se tiñe al pasar el cursor */
    .vista::after {
      content: '';
      position: absolute;
      inset: 9px;
      border: 1.5px dashed rgb(22 20 17 / 0.14);
      border-radius: calc(var(--radio) - 6px);
      pointer-events: none;
      transition: border-color 0.35s ease;
    }
    @media (hover: hover) and (pointer: fine) {
      .tarjeta:hover .vista::after {
        border-color: rgb(194 80 42 / 0.55);
      }
    }
    .vista .foto {
      position: relative;
      z-index: 1;
    }
    /* Sombra de contacto: la prenda se apoya en la losa; al elevarse, la sombra se encoge y aclara */
    .sombra-suelo {
      position: absolute;
      left: 22%;
      right: 22%;
      bottom: 9%;
      height: 22px;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgb(22 20 17 / 0.26), transparent);
      filter: blur(3px);
      transition:
        transform 0.6s var(--ease),
        opacity 0.6s var(--ease);
    }
    @media (hover: hover) and (pointer: fine) {
      .tarjeta:hover .sombra-suelo {
        transform: scaleX(0.86);
        opacity: 0.6;
      }
    }
    /* Etiqueta tejida de género, cosida en la esquina (puntada interior); mujer en terracota */
    .genero {
      position: absolute;
      top: 1.1rem;
      right: 1.1rem;
      z-index: 2;
      padding: 0.4rem 0.7rem;
      border-radius: 3px;
      background: var(--tinta);
      color: var(--papel);
      font: 600 0.62rem/1 var(--mono);
      letter-spacing: 0.16em;
      text-transform: uppercase;
      outline: 1px dashed rgb(243 239 232 / 0.5);
      outline-offset: -4px;
      box-shadow: 0 2px 0 rgb(22 20 17 / 0.18), 0 8px 18px -10px rgb(22 20 17 / 0.5);
    }
    .genero.mujer {
      background: var(--acento);
    }
    /* Etiqueta colgante (Dry fit): ojal, hilo y un leve vaivén al pasar el cursor */
    .etiqueta {
      position: absolute;
      top: 1.6rem;
      left: 1.3rem;
      z-index: 2;
      padding: 0.45rem 0.7rem 0.45rem 1.35rem;
      border-radius: 4px 6px 6px 4px;
      background: var(--tarjeta);
      color: var(--tinta);
      font: 600 0.62rem/1 var(--mono);
      letter-spacing: 0.12em;
      text-transform: uppercase;
      box-shadow: 0 6px 14px -8px rgb(22 20 17 / 0.45);
      transform: rotate(-7deg);
      transform-origin: 8px 50%;
      transition: transform 0.6s var(--ease);
    }
    .etiqueta::before {
      content: '';
      position: absolute;
      left: 6px;
      top: 50%;
      width: 6px;
      height: 6px;
      margin-top: -3px;
      border-radius: 50%;
      background: var(--losa);
      box-shadow: inset 0 0 0 1.5px rgb(22 20 17 / 0.35);
    }
    .etiqueta::after {
      content: '';
      position: absolute;
      left: 8px;
      bottom: 100%;
      width: 1px;
      height: 14px;
      background: rgb(22 20 17 / 0.4);
      transform: rotate(18deg);
      transform-origin: bottom;
    }
    @media (hover: hover) and (pointer: fine) {
      .tarjeta:hover .etiqueta {
        transform: rotate(-2deg);
      }
    }
    .ficha {
      margin: 0 0 0.1rem;
      font: 500 0.66rem var(--mono);
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--acento);
    }
    /* Parche bordado del hero: círculo con puntada y relieve, con el dato real del catálogo */
    .parche {
      position: absolute;
      top: 1.1rem;
      right: 1.1rem;
      z-index: 3;
      display: grid;
      place-content: center;
      justify-items: center;
      width: 96px;
      height: 96px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #d56a42, var(--acento) 60%, #9e3d1d);
      color: var(--acento-ink);
      font: 600 0.58rem/1.15 var(--mono);
      letter-spacing: 0.14em;
      text-transform: uppercase;
      text-shadow: 0 1px 0 rgb(0 0 0 / 0.25);
      outline: 1.5px dashed rgb(255 248 241 / 0.7);
      outline-offset: -7px;
      box-shadow:
        inset 0 -3px 6px rgb(0 0 0 / 0.25),
        inset 0 2px 4px rgb(255 255 255 / 0.25),
        0 10px 22px -10px rgb(22 20 17 / 0.6);
      transform: rotate(-10deg);
      animation: coser 0.9s var(--ease) 1.2s backwards;
    }
    .parche-num {
      font: 400 1.9rem/1 var(--serif);
      letter-spacing: 0;
    }
    @keyframes coser {
      from {
        opacity: 0;
        transform: rotate(-30deg) scale(0.8);
      }
    }

    .info {
      margin-top: auto;
      padding: 1.2rem 0.25rem 0;
      display: grid;
      align-content: start;
      gap: 0.4rem;
      min-height: 8.5rem;
    }
    .tarjeta h3 {
      font-size: 1.7rem;
      line-height: 1.05;
      margin: 0;
    }

    /* Bloques Hombre / Mujer */
    .grupo-genero {
      margin-top: 2.5rem;
    }
    .grupo-genero + .grupo-genero {
      margin-top: clamp(3rem, 6vw, 5rem);
    }
    .grupo-cabecera {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      margin-bottom: 1.5rem;
      padding-bottom: 0.85rem;
      border-bottom: 1px solid var(--linea);
    }
    .grupo-cabecera h2 {
      font-size: clamp(2rem, 3.6vw, 3rem);
    }
    /* El nombre recibe una flecha que entra deslizando al pasar el cursor */
    .tarjeta h3 {
      display: flex;
      align-items: baseline;
      gap: 0.4rem;
    }
    .tarjeta h3::after {
      content: '→';
      font-family: var(--sans);
      font-size: 0.7em;
      color: var(--acento);
      opacity: 0;
      transform: translateX(-6px);
      transition:
        opacity 0.25s ease,
        transform 0.3s var(--ease);
    }
    @media (hover: hover) and (pointer: fine) {
      .tarjeta:hover h3::after {
        opacity: 1;
        transform: none;
      }
    }
    .material {
      margin: 0;
      font-family: var(--mono);
      font-size: 0.72rem;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--tinta-3);
    }
    /* Colores en una sola fila alineada bajo el material */
    .colores {
      display: flex;
      gap: 0.25rem;
      margin-top: 0.6rem;
      flex-wrap: nowrap;
      align-items: center;
    }
    .punto {
      display: inline-block;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 1px solid rgb(22 19 15 / 0.2);
      box-shadow: inset 0 0 0 2px var(--papel);
    }
    .selector-color {
      display: grid;
      place-items: center;
      flex: 0 0 32px;
      width: 32px;
      height: 32px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      cursor: pointer;
    }
    .selector-color .punto {
      transition: transform 0.2s var(--ease);
    }
    /* Predeterminado: círculo partido que sugiere "los colores de fábrica" */
    .punto.original {
      background: conic-gradient(var(--tinta) 0 50%, var(--tarjeta) 0 100%);
    }
    .selector-color:active .punto {
      transform: scale(0.88);
    }
    @media (hover: hover) and (pointer: fine) {
      .selector-color:hover .punto {
        transform: scale(1.15);
      }
    }
    .selector-color.activo .punto {
      outline: 2px solid var(--tinta);
      outline-offset: 2px;
    }
    .selector-color:focus-visible {
      outline: 2px solid var(--acento);
      outline-offset: 1px;
    }

    .vacio {
      text-align: center;
      padding: 4rem 1rem;
      display: grid;
      justify-items: center;
      gap: 1rem;
      color: var(--tinta-2);
    }

    @keyframes subir {
      from {
        opacity: 0;
        transform: translateY(26px);
      }
      to {
        opacity: 1;
        transform: none;
      }
    }
    /* La opacidad llega pronto a 1: la prenda nunca se ve translúcida sobre el fondo, solo se asienta */
    @keyframes prenda-entra {
      0% {
        opacity: 0;
        translate: 0 14px;
      }
      30% {
        opacity: 1;
      }
      100% {
        translate: 0 0;
      }
    }
  `,
})
export class CatalogoPage {
  private readonly catalogo = inject(CatalogoService);

  protected readonly valor = valor;
  protected readonly categorias = ['Todas', 'Hombre', 'Mujer'];
  protected readonly materiales = ['Pique', 'Dry fit', '50% poliéster', '50% algodón', '1 bordado', 'Tallas 28 a 48'];
  protected readonly palabrasMateriales = ['Piqué.', 'Dry fit.', 'Algodón.', 'Poliéster.', 'Bordado.'];
  protected readonly titular = 'Camisas que se sienten bien y se ven mejor.';

  protected readonly modelos = this.catalogo.productos.length;
  protected readonly telas = [
    {
      nombre: 'Piqué',
      texto: 'Tejido con textura en relieve que respira y mantiene la forma. El clásico de la playera polo.',
      uso: 'uniforme diario, oficina y escuela',
      modelos: this.catalogo.productos.filter((p) => p.material.includes('Pique')),
    },
    {
      nombre: 'Dry fit',
      texto: 'Tejido liso y ligero que deja salir la humedad y seca rápido. Se siente fresco todo el día.',
      uso: 'eventos, deporte y jornadas de mucho movimiento',
      modelos: this.catalogo.productos.filter((p) => p.material.includes('Dry fit')),
    },
  ];
  protected readonly preguntas = [
    { p: '¿El bordado tiene costo extra?', r: 'No. Cada playera incluye un bordado.' },
    { p: '¿Qué tallas manejan?', r: 'En hombre de la 28 a la 48; en mujer de XCH a XXXG. Todas las tallas en todos los modelos.' },
    {
      p: '¿Puedo ver la prenda en otro color?',
      r: 'Sí. En cada modelo eliges entre los colores disponibles y la vista previa tiñe la prenda real; los logos se ajustan para que se lean bien sobre el color nuevo.',
    },
    { p: '¿De qué está hecha la tela?', r: '50% poliéster y 50% algodón, en piqué o en dry fit según el modelo.' },
    { p: '¿Cómo recibo mi cotización?', r: 'Al enviar el formulario de la prenda te llega una copia por correo y el equipo de servicio la revisa.' },
  ];
  protected readonly tallas = new Set(this.catalogo.productos.flatMap((p) => p.tallas)).size;
  protected readonly colores = new Set(this.catalogo.productos.flatMap((p) => p.colores.map((c) => c.nombre))).size;

  protected readonly texto = signal('');
  protected readonly categoria = signal('Todas');
  protected readonly resultados = computed(() => this.catalogo.buscar(this.texto(), this.categoria()));
  /** Resultados separados por corte: primero hombre, luego mujer (solo los grupos con prendas). */
  protected readonly grupos = computed(() =>
    (['Hombre', 'Mujer'] as const)
      .map((genero) => ({ genero, prendas: this.resultados().filter((p) => p.genero === genero) }))
      .filter((g) => g.prendas.length),
  );
  /** Mantiene cada selección ligada a su propia tarjeta. */
  private readonly variantes = signal<ReadonlyMap<string, ColorProducto>>(new Map());

  protected colorActivo(slug: string): ColorProducto | null {
    return this.variantes().get(slug) ?? null;
  }

  protected elegirColor(slug: string, color: ColorProducto): void {
    this.variantes.update((actuales) => {
      const siguientes = new Map(actuales);
      if (actuales.get(slug)?.nombre === color.nombre) siguientes.delete(slug);
      else siguientes.set(slug, color);
      return siguientes;
    });
  }

  /** Prendas con recorte, que rotan en el escenario del hero con su lower third. */
  private readonly destacados: Producto[] = this.catalogo.productos.filter((p) => !!p.recorte).slice(0, 5);
  protected readonly indiceDestacado = signal(0);
  protected readonly destacado = computed(() => this.destacados[this.indiceDestacado()]);
  /** true mientras la prenda destacada se desvanece; la nueva entra con fundido al terminar. */
  protected readonly ocultando = signal(false);

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      if (reducirMovimiento() || this.destacados.length < 2) return;
      let pendiente = 0;
      const cambiar = () => {
        this.ocultando.set(true);
        pendiente = window.setTimeout(() => {
          this.indiceDestacado.update((i) => (i + 1) % this.destacados.length);
          /* Breve pausa para que la prenda nueva nazca invisible y luego aparezca */
          pendiente = window.setTimeout(() => this.ocultando.set(false), 40);
        }, 500);
      };
      const id = window.setInterval(cambiar, 4500);
      destruir.onDestroy(() => {
        clearInterval(id);
        clearTimeout(pendiente);
      });
    });
  }

  /** Mueve el foco de luz de la tarjeta hacia el cursor. */
  protected foco(evento: PointerEvent): void {
    const el = evento.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${evento.clientX - r.left}px`);
    el.style.setProperty('--my', `${evento.clientY - r.top}px`);
  }

  /** Vuelve la tarjeta a la foto original de la camisa. */
  protected restablecer(slug: string): void {
    this.variantes.update((actuales) => {
      const siguientes = new Map(actuales);
      siguientes.delete(slug);
      return siguientes;
    });
  }

  protected limpiar(): void {
    this.texto.set('');
    this.categoria.set('Todas');
  }
}
