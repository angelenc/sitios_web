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
import { muestraOriginal } from '../../utils/colores';
import { normalizar, valor } from '../../utils/texto';
import { reducirMovimiento } from '../../utils/movimiento';
import { muestraP3 } from '../../utils/p3';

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
  templateUrl: './catalogo.page.html',
  styleUrl: './catalogo.page.scss',
})
export class CatalogoPage {
  private readonly catalogo = inject(CatalogoService);

  protected readonly valor = valor;
  protected readonly muestraOriginal = muestraOriginal;
  protected readonly muestraP3 = muestraP3;
  protected readonly categorias = ['Todas', 'Hombre', 'Mujer', 'Camisas', 'Equipo alimenticio', 'Gorras'];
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
  protected readonly resultados = computed(() => this.buscar(this.texto(), this.categoria()));
  /** Resultados por sección: polos de hombre, polos de mujer, camisas, equipo alimenticio y gorras (solo los grupos con prendas). */
  protected readonly grupos = computed(() => {
    const r = this.resultados();
    return [
      { clave: 'Hombre', titulo: 'Playeras de hombre', prendas: r.filter((p) => p.categoria === 'Polos' && p.genero === 'Hombre') },
      { clave: 'Mujer', titulo: 'Playeras de mujer', prendas: r.filter((p) => p.categoria === 'Polos' && p.genero === 'Mujer') },
      { clave: 'Camisas', titulo: 'Camisas Oxford', prendas: r.filter((p) => p.categoria === 'Camisas') },
      { clave: 'Alimenticio', titulo: 'Equipo alimenticio', prendas: r.filter((p) => p.categoria === 'Equipo alimenticio') },
      { clave: 'Gorras', titulo: 'Gorras', prendas: r.filter((p) => p.categoria === 'Gorras') },
    ].filter((g) => g.prendas.length);
  });
  /** Mantiene cada selección ligada a su propia tarjeta. */
  private readonly variantes = signal<ReadonlyMap<string, ColorProducto>>(new Map());

  /** Cada palabra debe aparecer en algún campo del producto ("camisa polo" -> Polo Piqué). */
  private buscar(texto: string, categoria: string): Producto[] {
    const terminos = normalizar(texto).split(/\s+/).filter(Boolean);
    return this.catalogo.productos.filter((p) => {
      // El filtro acepta género (Hombre / Mujer) o categoría
      if (categoria !== 'Todas' && p.categoria !== categoria && p.genero !== categoria) return false;
      const indice = normalizar(`${p.nombre} ${p.categoria} ${p.material} ${p.palabrasClave}`);
      return terminos.every((t) => indice.includes(t));
    });
  }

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

  /** true tras la primera entrada de las tarjetas: al filtrar o buscar ya no se repite. */
  protected readonly cargado = signal(false);

  /** true cuando «Cómo cotizar» entra en pantalla: ahí empieza a dibujarse el trazo de los iconos. */
  protected readonly pasosVisibles = signal(false);

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      const pasos = document.getElementById('como-cotizar');
      if (pasos) {
        const observador = new IntersectionObserver(
          ([e]) => {
            if (!e.isIntersecting) return;
            this.pasosVisibles.set(true);
            observador.disconnect();
          },
          { threshold: 0.3 },
        );
        observador.observe(pasos);
        destruir.onDestroy(() => observador.disconnect());
      }
      const entrada = window.setTimeout(() => this.cargado.set(true), 800);
      destruir.onDestroy(() => clearTimeout(entrada));
      if (reducirMovimiento() || this.destacados.length < 2) return;
      let pendiente = 0;
      const cambiar = () => {
        this.ocultando.set(true);
        pendiente = window.setTimeout(() => {
          this.indiceDestacado.update((i) => (i + 1) % this.destacados.length);
          /* Breve pausa para que la prenda nueva nazca invisible y luego aparezca */
          pendiente = window.setTimeout(() => this.ocultando.set(false), 40);
        }, 300);
      };
      const id = window.setInterval(cambiar, 4500);
      destruir.onDestroy(() => {
        clearInterval(id);
        clearTimeout(pendiente);
      });
    });
  }

  /**
   * Tarjeta que se está abriendo: solo ella lleva `view-transition-name` (con 25 nombres el navegador fotografiaba
   * todas las prendas en cada cambio de página).
   */
  protected readonly transicion = signal<string | null>(null);
  private cuadroFoco = 0;

  /** Mueve el foco de luz de la tarjeta hacia el cursor, una vez por fotograma. */
  protected foco(evento: PointerEvent): void {
    const el = evento.currentTarget as HTMLElement;
    const { clientX, clientY } = evento;
    cancelAnimationFrame(this.cuadroFoco);
    this.cuadroFoco = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${clientX - r.left}px`);
      el.style.setProperty('--my', `${clientY - r.top}px`);
    });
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
