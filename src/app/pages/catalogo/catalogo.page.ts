import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { Paso } from '../../components/bienvenida/ventana-categoria/apartados';
import { VentanaCategoriaComponent } from '../../components/bienvenida/ventana-categoria/ventana-categoria.component';
import { PrendaRecortadaComponent } from '../../components/prenda-recortada/prenda-recortada.component';
import { EscribirComponent } from '../../components/motion/escribir.component';
import { CineticaComponent } from '../../components/motion/cinetica.component';
import { EscenarioComponent } from '../../components/escenario/escenario.component';
import { GuiaTallasComponent } from '../../components/guia-tallas/guia-tallas.component';
import { ContadorComponent } from '../../components/motion/contador.component';
import { TercioInferiorComponent } from '../../components/motion/tercio-inferior.component';
import { SolComponent } from '../../components/motion/sol.component';
import { PalomitaComponent } from '../../components/motion/palomita.component';
import { PreguntasComponent } from '../../components/preguntas/preguntas.component';
import { RouterLink } from '@angular/router';
import { LuzEstudioDirective } from '../../directives/luz-estudio.directive';
import { ColorProducto, Producto } from '../../models/producto.model';
import { CatalogoService } from '../../services/catalogo.service';
import { muestraOriginal, tonoDeFondo } from '../../utils/colores';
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
    GuiaTallasComponent,
    EscenarioComponent,
    VentanaCategoriaComponent,
    PalomitaComponent,
    PreguntasComponent,
    LuzEstudioDirective,
  ],
  templateUrl: './catalogo.page.html',
  styleUrl: './catalogo.page.scss',
})
export class CatalogoPage {
  private readonly catalogo = inject(CatalogoService);

  protected readonly valor = valor;
  protected readonly muestraOriginal = muestraOriginal;
  protected readonly muestraP3 = muestraP3;
  protected readonly tonoDeFondo = tonoDeFondo;
  protected readonly categorias = ['Todas', 'Polos', 'Camisas', 'Equipo alimenticio', 'Gorras'];
  protected readonly materiales = ['Pique', 'Dry fit', '50% poliéster', '50% algodón', '1 bordado', 'Tallas 28 a 48'];
  protected readonly palabrasMateriales = ['Piqué.', 'Dry fit.', 'Algodón.', 'Poliéster.', 'Bordado.'];
  protected readonly titular = 'Vestir bien a tu equipo es cuidarlo.';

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
  protected readonly tallas = new Set(this.catalogo.productos.flatMap((p) => p.tallas)).size;
  protected readonly colores = new Set(this.catalogo.productos.flatMap((p) => p.colores.map((c) => c.nombre))).size;

  protected readonly texto = signal('');
  protected readonly categoria = signal('Todas');
  protected readonly resultados = computed(() => this.buscar(this.texto(), this.categoria()));
  /** Resultados por sección: polos, camisas, equipo alimenticio y gorras (solo los grupos con prendas). */
  protected readonly grupos = computed(() => {
    const r = this.resultados();
    return [
      { clave: 'Polos', titulo: 'Playeras polo', prendas: r.filter((p) => p.categoria === 'Polos') },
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
      if (categoria !== 'Todas' && p.categoria !== categoria) return false;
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
      let descargando = false;
      let fuera = false;
      const cambiar = async () => {
        if (descargando) return;
        // La siguiente prenda se descarga antes de quitar la actual: con red lenta el marco se quedaba vacío
        descargando = true;
        const foto = new Image();
        foto.src = this.destacados[(this.indiceDestacado() + 1) % this.destacados.length].recorte!;
        await foto.decode().catch(() => undefined);
        descargando = false;
        if (fuera) return;
        this.ocultando.set(true);
        pendiente = window.setTimeout(() => {
          this.indiceDestacado.update((i) => (i + 1) % this.destacados.length);
          /* Breve pausa para que la prenda nueva nazca invisible y luego aparezca */
          pendiente = window.setTimeout(() => this.ocultando.set(false), 40);
        }, 300);
      };
      const id = window.setInterval(cambiar, 4500);
      destruir.onDestroy(() => {
        fuera = true;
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

  /** Colores de las tarjetas ya tocadas: se calculan en segundo plano solo para esas (generarlos todos bloquearía la página). */
  protected readonly precargadas = signal<ReadonlyMap<string, readonly string[]>>(new Map());
  protected readonly sinVariantes: readonly string[] = [];

  protected precargar(p: Producto): void {
    if (this.precargadas().has(p.slug)) return;
    this.precargadas.update((m) => new Map(m).set(p.slug, p.colores.map((c) => c.hex)));
  }

  /** Vuelve la tarjeta a la foto original de la camisa. */
  protected restablecer(slug: string): void {
    this.variantes.update((actuales) => {
      const siguientes = new Map(actuales);
      siguientes.delete(slug);
      return siguientes;
    });
  }

  // «Cómo cotizar»: cada paso abre su ventana y la página de atrás se queda quieta
  protected readonly ventana = signal<{ paso: Paso; origen: Element; boton: HTMLButtonElement } | null>(null);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private pausadas: Animation[] = [];

  protected abrirPaso(paso: Paso, evento: Event): void {
    const boton = evento.currentTarget as HTMLButtonElement;
    this.pausadas = this.raiz.getAnimations({ subtree: true }).filter(
      // las de las tarjetas se pausan por CSS (.quieta): un play() desde aquí les quitaría la pausa fuera de pantalla
      (a) => a instanceof CSSAnimation && a.playState === 'running' && !(a.effect as KeyframeEffect).target?.closest('.vista'),
    );
    this.pausadas.forEach((a) => a.pause());
    this.ventana.set({ paso, boton, origen: boton.closest('li')!.querySelector('svg')! });
  }

  protected cerrarPaso(): void {
    const boton = this.ventana()?.boton;
    this.ventana.set(null);
    this.pausadas.forEach((a) => a.play());
    boton?.focus({ preventScroll: true });
  }

  protected limpiar(): void {
    this.texto.set('');
    this.categoria.set('Todas');
  }
}
