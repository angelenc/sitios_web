import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, input, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { GuiaTallasComponent } from '../../components/guia-tallas/guia-tallas.component';
import { TercioInferiorComponent } from '../../components/motion/tercio-inferior.component';
import { PrendaRecortadaComponent } from '../../components/prenda-recortada/prenda-recortada.component';
import { EscenarioComponent } from '../../components/escenario/escenario.component';
import { LuzEstudioDirective } from '../../directives/luz-estudio.directive';
import { ImantarDirective } from '../../directives/imantar.directive';
import { ColorProducto, Producto, TIPO_CORTE } from '../../models/producto.model';
import { AvisoService } from '../../services/aviso.service';
import { CarritoService } from '../../services/carrito.service';
import { CatalogoService } from '../../services/catalogo.service';
import { COLOR_ORIGINAL, muestraOriginal, piezasDeColor, tonoDeFondo } from '../../utils/colores';
import { deHombre, deMujer, unirTalla } from '../../utils/tallas';
import { reducirMovimiento } from '../../utils/movimiento';
import { muestraP3 } from '../../utils/p3';
import { Reparto } from '../../utils/reparto';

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
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, PrendaRecortadaComponent, TercioInferiorComponent, ImantarDirective, EscenarioComponent, LuzEstudioDirective, GuiaTallasComponent],
  templateUrl: './producto.page.html',
  styleUrl: './producto.page.scss',
})
export class ProductoPage {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly slug = input.required<string>();

  private readonly catalogo = inject(CatalogoService);
  private readonly carrito = inject(CarritoService);
  private readonly router = inject(Router);
  private readonly notificacion = inject(AvisoService);

  protected readonly tipo = TIPO_CORTE;
  protected readonly muestraOriginal = muestraOriginal;
  protected readonly tonoDeFondo = tonoDeFondo;
  protected readonly muestraP3 = muestraP3;
  protected readonly deHombre = deHombre;
  protected readonly deMujer = deMujer;

  // Prenda y precio
  protected readonly producto = computed(() => this.catalogo.porSlug(this.slug()));
  protected readonly precio = computed(() => this.catalogo.precioDe(this.slug()));
  /** Colores de la prenda, para precargar todas sus variantes. */
  protected readonly hexes = computed(() => this.producto()?.colores.map((c) => c.hex) ?? []);
  /** Cuatro modelos más de la misma categoría, empezando por los que siguen a este en el catálogo. */
  protected readonly otros = computed(() => {
    const p = this.producto();
    if (!p) return [];
    const mismos = this.catalogo.productos.filter((o) => o.categoria === p.categoria);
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

  // Talla: número, letra o ambos. Puede quedar vacía: el carrito la pide antes de cotizar
  protected readonly form = inject(FormBuilder).nonNullable.group({ numero: '', letra: '' });

  /** Se intentó agregar al carrito: pide el reparto completo. */
  protected readonly intentadoCarrito = signal(false);
  protected readonly errorReparto = computed(() => this.intentadoCarrito() && this.reparto.faltan() !== 0);

  /** Al abrir otra prenda se empieza de cero: una pieza, todas del color original. */
  private readonly reinicio = effect(() => {
    this.slug();
    this.cantidad.set(1);
    this.reparto.reiniciar();
  });

  protected bordados(p: Producto): string {
    return p.bordados === 2 ? '2 bordados' : '1 bordado';
  }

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

  protected talla(): string {
    const { numero, letra } = this.form.getRawValue();
    return unirTalla(numero, letra);
  }

  /** Pulsar la talla ya elegida la quita: con dos grupos, una puede sobrar. El clic llega antes de que cambie el valor. */
  protected alternarTalla(control: FormControl<string>, talla: string): void {
    if (control.value === talla) control.setValue('');
  }

  /** Guarda la prenda en el carrito y va a verlo. La talla se puede dejar para elegirla en el carrito. */
  protected agregarAlCarrito(p: Producto): void {
    this.intentadoCarrito.set(true);
    if (this.reparto.faltan() !== 0) {
      // en celular el botón va fijo abajo y el aviso puede quedar fuera de la pantalla
      setTimeout(() => this.host.querySelector('.piezas .error')?.scrollIntoView({ behavior: reducirMovimiento() ? 'auto' : 'smooth', block: 'center' }));
      return;
    }
    this.carrito.agregar({
      slug: p.slug,
      nombre: p.nombre,
      talla: this.talla(),
      lineas: this.reparto.lineas(),
      cantidad: this.cantidad(),
      imagen: p.recorte ?? p.foto,
      precioUnitario: this.precio()?.final ?? null,
    });
    this.notificacion.mostrar('Agregado al carrito');
    void this.router.navigateByUrl('/carrito');
  }
}
