import { Component, inject, computed, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ClientesService } from '../../services/clientes.service';
import { normalizar, valor } from '../../utils/texto';

@Component({
  selector: 'app-clientes',
  imports: [ReactiveFormsModule],
  template: `
    <section class="cabeza">
      <p class="kicker">Base de clientes</p>
      <h1 class="titulo">Clientes</h1>
      <p class="lead">
        Quien pide una cotización aparece aquí automáticamente. También puedes registrar a alguien a mano.
      </p>
    </section>

    <div class="dos-columnas">
      <form class="tarjeta-form" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <h2>Nuevo cliente</h2>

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
          <span>Dirección</span>
          <textarea formControlName="direccion" rows="2" autocomplete="street-address"></textarea>
          @if (error(form.controls.direccion)) {
            <small class="error">La dirección debe tener al menos 8 caracteres.</small>
          }
        </label>

        <button type="submit" class="boton principal">Guardar cliente</button>

        @if (guardado(); as nombre) {
          <p class="ok" role="status">Cliente guardado: {{ nombre }}.</p>
        }
      </form>

      <div class="lista">
        <label class="buscador">
          <span class="visualmente-oculto">Buscar cliente</span>
          <input
            type="search"
            placeholder="Buscar por nombre, correo o dirección"
            autocomplete="off"
            [value]="busqueda()"
            (input)="busqueda.set(valor($event))"
          />
        </label>

        <p class="conteo">{{ lista().length }} {{ lista().length === 1 ? 'cliente' : 'clientes' }}</p>

        @for (c of lista(); track c.id) {
          <article class="cliente">
            <div>
              <h3>{{ c.nombre }}</h3>
              <p class="correo">{{ c.correo }}</p>
              <p class="direccion">{{ c.direccion }}</p>
            </div>
            <span class="pedidos">{{ cotizacionesDe(c.correo) }} {{ cotizacionesDe(c.correo) === 1 ? 'cotización' : 'cotizaciones' }}</span>
          </article>
        } @empty {
          <p class="vacio">Sin resultados para “{{ busqueda() }}”.</p>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      max-width: 1400px;
      margin: 0 auto;
      padding: clamp(2.5rem, 6vw, 5rem) clamp(1.25rem, 5vw, 4rem) 6rem;
    }
    .kicker {
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--acento);
      margin: 0 0 1rem;
    }
    .titulo {
      font-family: var(--serif);
      font-weight: 360;
      font-size: clamp(2.6rem, 5vw, 4.2rem);
      letter-spacing: -0.02em;
      margin: 0 0 0.75rem;
    }
    .lead {
      color: var(--tinta-2);
      max-width: 56ch;
      margin: 0 0 3rem;
    }

    .dos-columnas {
      display: grid;
      grid-template-columns: minmax(0, 380px) minmax(0, 1fr);
      gap: clamp(2rem, 4vw, 4rem);
      align-items: start;
    }
    @media (max-width: 860px) {
      .dos-columnas {
        grid-template-columns: 1fr;
      }
    }

    .tarjeta-form {
      display: grid;
      gap: 1.1rem;
      padding: 2rem;
      border-radius: var(--radio);
      background: #fbf8f2;
      border: 1px solid var(--linea);
      position: sticky;
      top: 6rem;
    }
    .tarjeta-form h2 {
      font-size: 1.8rem;
      margin: 0 0 0.25rem;
    }
    .ok {
      color: var(--bosque);
      font-weight: 600;
      margin: 0;
    }
    .error {
      color: #a33a1c;
      font-size: 0.82rem;
    }

    .lista {
      display: grid;
      gap: 1rem;
      align-content: start;
    }
    .buscador input {
      width: 100%;
      padding: 0.95rem 1.3rem;
      border-radius: 999px;
      background: #fbf8f2;
    }
    .conteo {
      margin: 0.5rem 0 0.25rem;
      font-size: 0.9rem;
      color: var(--tinta-3);
    }
    .cliente {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      padding: 1.4rem 1.6rem;
      border-radius: var(--radio);
      border: 1px solid var(--linea);
      background: #fbf8f2;
      transition:
        transform 0.35s var(--ease),
        box-shadow 0.35s var(--ease);
      animation: subir 0.6s var(--ease) both;
    }
    .cliente:hover {
      transform: translateY(-2px);
      box-shadow: 0 18px 40px -24px rgb(22 19 15 / 0.35);
    }
    .cliente h3 {
      font-size: 1.4rem;
      margin: 0 0 0.25rem;
    }
    .cliente p {
      margin: 0;
    }
    .correo {
      color: var(--tinta-2);
      font-size: 0.92rem;
    }
    .direccion {
      color: var(--tinta-3);
      font-size: 0.88rem;
    }
    .pedidos {
      flex-shrink: 0;
      font-size: 0.78rem;
      font-weight: 700;
      padding: 0.4rem 0.8rem;
      border-radius: 999px;
      background: var(--papel-2);
      color: var(--tinta-2);
    }
    .vacio {
      color: var(--tinta-3);
    }

    @keyframes subir {
      from {
        opacity: 0;
        transform: translateY(18px);
      }
    }
  `,
})
export class ClientesPage {
  private readonly svc = inject(ClientesService);
  private readonly fb = inject(FormBuilder);

  protected readonly valor = valor;
  protected readonly busqueda = signal('');
  protected readonly guardado = signal<string | null>(null);
  private readonly intentado = signal(false);

  protected readonly lista = computed(() => {
    const termino = normalizar(this.busqueda());
    return this.svc
      .clientes()
      .filter((c) => normalizar(`${c.nombre} ${c.correo} ${c.direccion}`).includes(termino));
  });

  protected readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    correo: ['', [Validators.required, Validators.email]],
    direccion: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected error(control: AbstractControl): boolean {
    return control.invalid && this.intentado();
  }

  protected cotizacionesDe(correo: string): number {
    return this.svc.cotizacionesDe(correo);
  }

  protected guardar(): void {
    this.intentado.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const cliente = this.svc.agregar(this.form.getRawValue());
    this.guardado.set(cliente.nombre);
    this.form.reset();
    this.intentado.set(false);
  }
}
