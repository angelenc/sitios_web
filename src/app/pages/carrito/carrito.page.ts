import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CamposClienteComponent } from '../../components/campos-cliente/campos-cliente.component';
import { CarritoVacioComponent } from '../../components/carrito-vacio/carrito-vacio.component';
import { PalomitaComponent } from '../../components/motion/palomita.component';
import { Cotizacion } from '../../models/pedido.model';
import { AvisoService } from '../../services/aviso.service';
import { CarritoService } from '../../services/carrito.service';
import { CatalogoService } from '../../services/catalogo.service';
import { ClientesService } from '../../services/clientes.service';
import { mensajeDeError } from '../../utils/api';
import { detalleLineas } from '../../utils/colores';
import { reducirMovimiento } from '../../utils/movimiento';
import { crearFormCliente, datosDeCliente } from '../../utils/validadores';

@Component({
  selector: 'app-carrito',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, CamposClienteComponent, PalomitaComponent, CarritoVacioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carrito.page.html',
  styleUrl: './carrito.page.scss',
})
export class CarritoPage {
  protected readonly carrito = inject(CarritoService);
  private readonly clientes = inject(ClientesService);
  private readonly notificacion = inject(AvisoService);
  private readonly catalogo = inject(CatalogoService);

  private readonly confirmacion = viewChild<ElementRef<HTMLElement>>('confirmacion');

  protected readonly detalleLineas = detalleLineas;
  protected readonly cliente = crearFormCliente();
  protected readonly intentado = signal(false);
  protected readonly enviando = signal(false);
  protected readonly errorEnvio = signal<string | null>(null);
  /** Pedidos ya levantados en esta visita (el carrito se vacía al enviarlos). */
  protected readonly confirmados = signal<Cotizacion[]>([]);
  protected readonly todosConCorreo = computed(() => this.confirmados().every((c) => c.correoEnviado));

  /** Prendas que aún no tienen talla: sin ella no se puede levantar el pedido. */
  protected readonly sinTalla = computed(() => this.carrito.items().filter((i) => !i.talla));

  protected tallasDe(slug: string): readonly string[] {
    return this.catalogo.porSlug(slug)?.tallas ?? [];
  }

  protected elegirTalla(id: string, evento: Event): void {
    this.carrito.cambiarTalla(id, (evento.target as HTMLSelectElement).value);
  }

  /** Levanta un pedido por cada prenda; lo que falle sigue en el carrito. */
  protected async levantar(): Promise<void> {
    this.intentado.set(true);
    if (this.cliente.invalid || this.carrito.prendas() === 0 || this.sinTalla().length > 0) {
      this.cliente.markAllAsTouched();
      return;
    }
    const cliente = datosDeCliente(this.cliente);
    this.enviando.set(true);
    this.errorEnvio.set(null);
    let enviados = 0;
    let sinCorreo = 0;
    for (const item of [...this.carrito.items()]) {
      try {
        const pedido = await this.clientes.cotizar({
          tipo: 'pedido',
          slug: item.slug,
          producto: item.nombre,
          talla: item.talla,
          lineas: item.lineas,
          cliente,
        });
        this.confirmados.update((lista) => [...lista, pedido]);
        this.carrito.quitar(item.id);
        enviados++;
        if (!pedido.correoEnviado) sinCorreo++;
      } catch (e) {
        const mensaje = mensajeDeError(e);
        this.errorEnvio.set(mensaje);
        this.notificacion.mostrar(mensaje, 'error');
        break;
      }
    }
    if (enviados > 0) {
      const texto = enviados === 1 ? 'Pedido levantado' : `${enviados} pedidos levantados`;
      if (sinCorreo === 0) this.notificacion.mostrar(texto);
      else this.notificacion.mostrar(`${texto}, pero el correo no se pudo enviar`, 'error');
    }
    this.enviando.set(false);
    // En celular el formulario queda muy abajo: se lleva la confirmación a la vista
    if (enviados > 0) setTimeout(() => this.confirmacion()?.nativeElement.scrollIntoView({ behavior: reducirMovimiento() ? 'auto' : 'smooth', block: 'center' }));
  }
}
