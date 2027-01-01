import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CamposClienteComponent } from '../../components/campos-cliente/campos-cliente.component';
import { CarritoVacioComponent } from '../../components/carrito-vacio/carrito-vacio.component';
import { PalomitaComponent } from '../../components/motion/palomita.component';
import { Cotizacion, ItemCarrito, TipoSolicitud } from '../../models/pedido.model';
import { AvisoService } from '../../services/aviso.service';
import { CarritoService } from '../../services/carrito.service';
import { CatalogoService } from '../../services/catalogo.service';
import { ClientesService } from '../../services/clientes.service';
import { CORREO_PRUEBA, mensajeDeError } from '../../utils/api';
import { detalleLineas } from '../../utils/colores';
import { reducirMovimiento } from '../../utils/movimiento';
import { deHombre, deMujer, separarTalla, unirTalla } from '../../utils/tallas';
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

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly confirmacion = viewChild<ElementRef<HTMLElement>>('confirmacion');
  private readonly aviso = viewChild<ElementRef<HTMLDialogElement>>('aviso');
  private readonly exito = viewChild<ElementRef<HTMLDialogElement>>('exito');

  protected readonly destino = CORREO_PRUEBA;

  protected readonly detalleLineas = detalleLineas;
  protected readonly cliente = crearFormCliente();
  protected readonly intentado = signal(false);
  /** Lo que se está enviando; nulo si nada. */
  protected readonly enviando = signal<TipoSolicitud | null>(null);
  protected readonly errorEnvio = signal<string | null>(null);
  /** Cotizaciones o pedidos ya enviados en esta visita (el carrito se vacía al enviarlos). */
  protected readonly confirmados = signal<Cotizacion[]>([]);
  protected readonly todosConCorreo = computed(() => this.confirmados().every((c) => c.correoEnviado));

  protected readonly esCotizacion = computed(() => this.confirmados()[0]?.tipo === 'cotizacion');

  /** Prendas que aún no tienen talla: sin ella no se puede enviar nada. */
  protected readonly sinTalla = computed(() => this.carrito.items().filter((i) => this.llevaTalla(i) && !i.talla));

  /** Las gorras no llevan talla. Una prenda que ya no está en el catálogo sí la pide. */
  protected llevaTalla(item: ItemCarrito): boolean {
    return this.catalogo.porSlug(item.slug)?.tallas.length !== 0;
  }

  /** Los dos selectores de una prenda: basta con llenar uno. */
  protected selectores(item: ItemCarrito) {
    const tallas = this.catalogo.porSlug(item.slug)?.tallas ?? [];
    const { numero, letra } = separarTalla(item.talla);
    return [
      { parte: 'numero' as const, rotulo: 'Talla', vacio: 'Número…', valor: numero, tallas: deHombre(tallas) },
      { parte: 'letra' as const, rotulo: 'Tamaño', vacio: 'Letra…', valor: letra, tallas: deMujer(tallas) },
    ];
  }

  protected elegirTalla(item: ItemCarrito, parte: 'numero' | 'letra', evento: Event): void {
    const partes = { ...separarTalla(item.talla), [parte]: (evento.target as HTMLSelectElement).value };
    this.carrito.cambiarTalla(item.id, unirTalla(partes.numero, partes.letra));
  }

  /** «Cotizar»: si todo está completo, pide confirmar antes de enviar. */
  protected cotizar(): void {
    if (this.completo('cotizar')) this.aviso()?.nativeElement.showModal();
  }

  protected levantar(): void {
    if (this.completo('levantar el pedido')) void this.enviar('pedido');
  }

  protected confirmarCotizacion(): void {
    this.aviso()?.nativeElement.close();
    void this.enviar('cotizacion');
  }

  /** Si falta algo lo dice por su nombre y lleva al primer campo con error, que puede estar fuera de la pantalla. */
  private completo(accion: string): boolean {
    this.intentado.set(true);
    const { nombre, correo, direccion } = this.cliente.controls;
    const faltan = [
      this.sinTalla().length > 0 ? 'talla' : '',
      nombre.invalid ? 'nombre' : '',
      correo.invalid ? 'correo' : '',
      direccion.invalid ? 'dirección' : '',
    ].filter(Boolean);
    if (faltan.length === 0) return this.carrito.prendas() > 0;
    this.cliente.markAllAsTouched();
    this.notificacion.mostrar(`Faltan datos para ${accion}: ${faltan.join(', ')}.`, 'error');
    setTimeout(() => {
      const campo = this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
      campo?.focus({ preventScroll: true }); // así el lector de pantalla lee el campo con su error
      campo?.scrollIntoView({ behavior: reducirMovimiento() ? 'auto' : 'smooth', block: 'center' });
    });
    return false;
  }

  /** Envía una solicitud por cada prenda; lo que falle sigue en el carrito. */
  private async enviar(tipo: TipoSolicitud): Promise<void> {
    const cliente = datosDeCliente(this.cliente);
    this.enviando.set(tipo);
    this.errorEnvio.set(null);
    this.confirmados.update((lista) => lista.filter((c) => c.tipo === tipo));
    let enviados = 0;
    let sinCorreo = 0;
    for (const item of [...this.carrito.items()]) {
      try {
        const solicitud = await this.clientes.cotizar({
          tipo,
          slug: item.slug,
          producto: item.nombre,
          talla: this.llevaTalla(item) ? item.talla : '',
          lineas: item.lineas,
          cliente,
        });
        this.confirmados.update((lista) => [...lista, solicitud]);
        this.carrito.quitar(item.id);
        enviados++;
        if (!solicitud.correoEnviado) sinCorreo++;
      } catch (e) {
        const mensaje = mensajeDeError(e);
        this.errorEnvio.set(mensaje);
        this.notificacion.mostrar(mensaje, 'error');
        break;
      }
    }
    this.enviando.set(null);
    if (enviados === 0) return;
    if (tipo === 'cotizacion') {
      setTimeout(() => this.exito()?.nativeElement.showModal());
      return;
    }
    const texto = enviados === 1 ? 'Pedido levantado' : `${enviados} pedidos levantados`;
    if (sinCorreo === 0) this.notificacion.mostrar(texto);
    else this.notificacion.mostrar(`${texto}, pero el correo no se pudo enviar`, 'error');
    setTimeout(() => this.verConfirmacion());
  }

  /** En celular el formulario queda muy abajo: se lleva la confirmación a la vista. */
  protected verConfirmacion(): void {
    this.confirmacion()?.nativeElement.scrollIntoView({ behavior: reducirMovimiento() ? 'auto' : 'smooth', block: 'center' });
  }
}
