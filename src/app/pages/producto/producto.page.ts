import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CamposClienteComponent } from '../../components/campos-cliente/campos-cliente.component';
import { TercioInferiorComponent } from '../../components/motion/tercio-inferior.component';
import { PrendaRecortadaComponent } from '../../components/prenda-recortada/prenda-recortada.component';
import { ImantarDirective } from '../../directives/imantar.directive';
import { Cotizacion } from '../../models/pedido.model';
import { ColorProducto, Producto, TIPO_CORTE } from '../../models/producto.model';
import { AvisoService } from '../../services/aviso.service';
import { CarritoService } from '../../services/carrito.service';
import { CatalogoService } from '../../services/catalogo.service';
import { ClientesService } from '../../services/clientes.service';
import { CORREO_PRUEBA, mensajeDeError } from '../../utils/api';
import { COLOR_ORIGINAL, detalleLineas, muestraOriginal, piezasDeColor } from '../../utils/colores';
import { reducirMovimiento } from '../../utils/movimiento';
import { muestraP3 } from '../../utils/p3';
import { Reparto } from '../../utils/reparto';
import { crearFormCliente, datosDeCliente } from '../../utils/validadores';

const MAX_PIEZAS = 1000;

/** Una fila del reparto: el color original o uno de los colores de la prenda. */
interface FilaColor {
  /** Nombre del color en la API. */
  nombre: string;
  etiqueta: string;
  hex: string | null;
}

@Component({
  selector: 'app-producto',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, PrendaRecortadaComponent, TercioInferiorComponent, ImantarDirective, CamposClienteComponent],
  templateUrl: './producto.page.html',
  styleUrl: './producto.page.scss',
})
export class ProductoPage {
  readonly slug = input.required<string>();

  private readonly catalogo = inject(CatalogoService);
  private readonly clientes = inject(ClientesService);
  private readonly carrito = inject(CarritoService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly notificacion = inject(AvisoService);
  private readonly aviso = viewChild<ElementRef<HTMLDialogElement>>('aviso');
  private readonly confirmacion = viewChild<ElementRef<HTMLElement>>('confirmacion');

  protected readonly destino = CORREO_PRUEBA;
  protected readonly tipo = TIPO_CORTE;
  protected readonly detalleLineas = detalleLineas;
  protected readonly muestraOriginal = muestraOriginal;
  protected readonly muestraP3 = muestraP3;

  // Prenda y precio
  protected readonly producto = computed(() => this.catalogo.porSlug(this.slug()));
  protected readonly precio = computed(() => this.catalogo.precioDe(this.slug()));
  /** Colores de la prenda, para precargar todas sus variantes. */
  protected readonly hexes = computed(() => this.producto()?.colores.map((c) => c.hex) ?? []);
  /** Cuatro modelos más del mismo corte, empezando por los que siguen a este en el catálogo. */
  protected readonly otros = computed(() => {
    const p = this.producto();
    if (!p) return [];
    const mismos = this.catalogo.productos.filter((o) => o.categoria === p.categoria && o.genero === p.genero);
    const i = mismos.indexOf(p);
    return [...mismos.slice(i + 1), ...mismos.slice(0, i)].slice(0, 4);
  });

  // Color que se está viendo (y a qué producto pertenece, para no arrastrarlo a otra prenda)
  private readonly variante = signal<{ slug: string; color: ColorProducto } | null>(null);

  // Piezas: el total del pedido y cómo se reparte entre colores
  protected readonly cantidad = signal(1);
  protected readonly reparto = new Reparto(this.cantidad);
  /** Una fila por color: primero el original y luego los colores de la prenda. */
  protected readonly filas = computed<FilaColor[]>(() => [
    { nombre: COLOR_ORIGINAL, etiqueta: 'Predeterminado', hex: null },
    ...(this.producto()?.colores ?? []).map((c) => ({ nombre: c.nombre, etiqueta: c.nombre, hex: c.hex })),
  ]);

  // Formularios: la talla y los datos del cliente
  protected readonly form = inject(FormBuilder).nonNullable.group({ talla: ['', Validators.required] });
  protected readonly cliente = crearFormCliente();

  // Estado del envío
  protected readonly intentado = signal(false);
  /** Se intentó agregar al carrito: pide el reparto completo (la talla y los datos del cliente se piden en el carrito). */
  protected readonly intentadoCarrito = signal(false);
  protected readonly errorReparto = computed(() => (this.intentado() || this.intentadoCarrito()) && this.reparto.faltan() !== 0);
  protected readonly enviando = signal(false);
  /** Por qué falló el envío, para mostrarlo debajo del formulario y en el aviso. */
  protected readonly errorEnvio = signal<string | null>(null);
  protected readonly confirmada = signal<Cotizacion | null>(null);

  /** Al abrir otra prenda se empieza de cero: una pieza, todas del color original. */
  private readonly reinicio = effect(() => {
    this.slug();
    this.cantidad.set(1);
    this.reparto.reiniciar();
  });

  protected colorActivo(slug: string): ColorProducto | null {
    const v = this.variante();
    return v && v.slug === slug ? v.color : null;
  }

  /** Vuelve a la prenda original si se pulsa el color ya elegido. */
  protected elegirColor(slug: string, color: ColorProducto): void {
    this.variante.set(this.colorActivo(slug)?.nombre === color.nombre ? null : { slug, color });
    this.reparto.seguir(this.colorActivo(slug)?.nombre ?? COLOR_ORIGINAL);
  }

  /** Vuelve a la foto original de la camisa (su diseño y colores de fábrica). */
  protected restablecer(): void {
    this.variante.set(null);
    this.reparto.seguir(COLOR_ORIGINAL);
  }

  /** Muestra la prenda en ese color; si solo hay un color repartido, las piezas se mudan a él. */
  protected verColor(p: Producto, f: FilaColor): void {
    const color = p.colores.find((c) => c.nombre === f.nombre);
    this.variante.set(color ? { slug: p.slug, color } : null);
    this.reparto.seguir(f.nombre);
  }

  protected cambiarCantidad(delta: number): void {
    this.fijar(this.cantidad() + delta);
  }

  protected fijarCantidad(evento: Event): void {
    this.fijar(Math.floor(Number((evento.target as HTMLInputElement).value)));
  }

  private fijar(valor: number): void {
    this.cantidad.set(Number.isFinite(valor) ? Math.min(MAX_PIEZAS, Math.max(1, valor)) : 1);
    this.reparto.ajustar(this.colorActivo(this.slug())?.nombre ?? COLOR_ORIGINAL);
  }

  /** "10 naranjas de 32": las piezas de ese color frente al total del pedido. */
  protected contador(color: string): string {
    return `${piezasDeColor(color, this.reparto.piezasDe(color))} de ${this.cantidad()}`;
  }

  protected resumenReparto(): string {
    const { faltan, asignadas } = this.reparto;
    const f = faltan();
    if (f === 0) return `Todas asignadas: ${this.cantidad()} de ${this.cantidad()}`;
    return `Asignadas ${asignadas()} de ${this.cantidad()} · ${f === 1 ? 'falta 1' : 'faltan ' + f} por asignar`;
  }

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
    const faltan = this.camposPendientes();
    if (faltan.length > 0) {
      this.form.markAllAsTouched();
      this.cliente.markAllAsTouched();
      // Los errores quedan en los campos, que suelen estar fuera de la pantalla: se avisa y se lleva al primero
      this.notificacion.mostrar(`Faltan datos para cotizar: ${faltan.join(', ')}.`, 'error');
      setTimeout(() => this.host.nativeElement.querySelector('.error')?.scrollIntoView({ behavior: reducirMovimiento() ? 'auto' : 'smooth', block: 'center' }));
      return;
    }
    this.aviso()?.nativeElement.showModal();
  }

  /** Lo que impide cotizar, con el nombre que ve el usuario en el formulario. */
  private camposPendientes(): string[] {
    const { nombre, correo, direccion } = this.cliente.controls;
    return [
      this.form.controls.talla.invalid ? 'talla' : '',
      this.reparto.faltan() !== 0 ? 'reparto de piezas' : '',
      nombre.invalid ? 'nombre' : '',
      correo.invalid ? 'correo' : '',
      direccion.invalid ? 'dirección' : '',
    ].filter(Boolean);
  }

  /** Guarda la prenda en el carrito y va a verlo. La talla se puede dejar para elegirla en el carrito. */
  protected agregarAlCarrito(p: Producto): void {
    this.intentadoCarrito.set(true);
    if (this.reparto.faltan() !== 0) return;
    this.carrito.agregar({
      slug: p.slug,
      nombre: p.nombre,
      talla: this.form.controls.talla.value,
      lineas: this.reparto.lineas(),
      cantidad: this.cantidad(),
      imagen: p.recorte ?? p.foto,
      precioUnitario: this.precio()?.final ?? null,
    });
    this.notificacion.mostrar('Agregado al carrito');
    void this.router.navigateByUrl('/carrito');
  }

  private cuadroInclinacion = 0;

  /** Inclina la imagen principal hacia el cursor y ubica el foco de luz, una vez por fotograma. */
  protected inclinar(evento: PointerEvent): void {
    const el = evento.currentTarget as HTMLElement;
    const { clientX, clientY } = evento;
    cancelAnimationFrame(this.cuadroInclinacion);
    this.cuadroInclinacion = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--rx', ((clientX - r.left) / r.width - 0.5).toFixed(3));
      el.style.setProperty('--ry', ((clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  }

  protected reiniciarInclinacion(evento: PointerEvent): void {
    cancelAnimationFrame(this.cuadroInclinacion);
    const el = evento.currentTarget as HTMLElement;
    el.style.setProperty('--rx', '0');
    el.style.setProperty('--ry', '0');
  }

  protected cerrarAviso(): void {
    this.aviso()?.nativeElement.close();
  }

  protected async confirmar(p: Producto): Promise<void> {
    this.cerrarAviso();
    this.enviando.set(true);
    this.errorEnvio.set(null);
    try {
      const cotizacion = await this.clientes.cotizar({
          tipo: 'cotizacion',
          slug: p.slug,
          producto: p.nombre,
          talla: this.form.controls.talla.value,
          lineas: this.reparto.lineas(),
          cliente: datosDeCliente(this.cliente),
      });
      this.confirmada.set(cotizacion);
      if (cotizacion.correoEnviado) this.notificacion.mostrar('Cotización enviada');
      else this.notificacion.mostrar('Cotización guardada, pero el correo no se pudo enviar', 'error');
      // La confirmación está debajo del formulario: se lleva a la vista para que se note
      setTimeout(() => this.confirmacion()?.nativeElement.scrollIntoView({ behavior: reducirMovimiento() ? 'auto' : 'smooth', block: 'center' }));
    } catch (e) {
      const mensaje = mensajeDeError(e);
      this.errorEnvio.set(mensaje);
      this.notificacion.mostrar(mensaje, 'error');
    } finally {
      this.enviando.set(false);
    }
  }
}
