import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { Paso } from '../../components/bienvenida/ventana-categoria/apartados';
import { VentanaCategoriaComponent } from '../../components/bienvenida/ventana-categoria/ventana-categoria.component';
import { AnatomiaComponent } from '../../components/anatomia/anatomia.component';
import { PrendaRecortadaComponent } from '../../components/prenda-recortada/prenda-recortada.component';
import { EscribirComponent } from '../../components/motion/escribir.component';
import { CineticaComponent } from '../../components/motion/cinetica.component';
import { EscenarioComponent } from '../../components/escenario/escenario.component';
import { CajaPolosComponent } from '../../components/caja-polos/caja-polos.component';
import { CartelesComponent } from '../../components/carteles/carteles.component';
import { GuiaTallasComponent } from '../../components/guia-tallas/guia-tallas.component';
import { ContadorComponent } from '../../components/motion/contador.component';
import { PalomitaComponent } from '../../components/motion/palomita.component';
import { PreguntasComponent } from '../../components/preguntas/preguntas.component';
import { RouterLink } from '@angular/router';
import { AlVerDirective } from '../../directives/al-ver.directive';
import { LuzEstudioDirective } from '../../directives/luz-estudio.directive';
import { ColorProducto, Producto, SECCIONES } from '../../models/producto.model';
import { CatalogoService } from '../../services/catalogo.service';
import { muestraOriginal, tonoDeFondo } from '../../utils/colores';
import { normalizar, valor } from '../../utils/texto';
import { muestraP3 } from '../../utils/p3';

@Component({
  selector: 'app-catalogo',
  imports: [
    RouterLink,
    PrendaRecortadaComponent,
    EscribirComponent,
    CineticaComponent,
    ContadorComponent,
    GuiaTallasComponent,
    CajaPolosComponent,
    CartelesComponent,
    EscenarioComponent,
    VentanaCategoriaComponent,
    PalomitaComponent,
    PreguntasComponent,
    AnatomiaComponent,
    LuzEstudioDirective,
    AlVerDirective,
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
  protected readonly categorias = ['Todas', ...SECCIONES.map((s) => s.categoria)].map((nombre) => ({
    nombre,
    total: this.catalogo.productos.filter((p) => nombre === 'Todas' || p.categoria === nombre).length,
  }));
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

  /** Camisas asomadas por las orillas: doce modelos distintos, de los que no tienen maniquí en la foto. */
  protected readonly asomadas = ['comand', 'subem', 'trimen', 'activ', 'just', 'versa', 'payis', 'olimpia', 'uros', 'clintec', 'stuk', 'mariner'];
  /** De sobra para la lista completa (las que no caben se recortan). La derecha va media vuelta adelantada: nunca coinciden. */
  protected readonly orillas = [
    { lado: 'izquierda', desde: 0 },
    { lado: 'derecha', desde: 6 },
  ].map(({ lado, desde }) => ({ lado, claves: Array.from({ length: 40 }, (_, i) => this.asomadas[(i + desde) % this.asomadas.length]) }));

  protected readonly texto = signal('');
  protected readonly categoria = signal('Todas');
  protected readonly resultados = computed(() => this.buscar(this.texto(), this.categoria()));
  /** Resultados por sección (solo las que tienen prendas). */
  protected readonly grupos = computed(() =>
    SECCIONES.map((s) => ({ clave: s.categoria.replaceAll(' ', '-'), titulo: s.titulo, prendas: this.resultados().filter((p) => p.categoria === s.categoria) })).filter(
      (g) => g.prendas.length,
    ),
  );
  /** Los filtros acompañan al bajar: al cambiar de sección se vuelve al principio de la lista. */
  protected elegirCategoria(nombre: string, lista: HTMLElement): void {
    this.categoria.set(nombre);
    if (lista.getBoundingClientRect().top < 0) lista.scrollIntoView({ behavior: 'instant' });
  }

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

  /** true tras la primera entrada de las tarjetas: al filtrar o buscar ya no se repite. */
  protected readonly cargado = signal(false);

  /** true cuando «Cómo cotizar» entra en pantalla: ahí empieza a dibujarse el trazo de los iconos. */
  protected readonly pasosVisibles = signal(false);

  private readonly filtros = viewChild.required<ElementRef<HTMLElement>>('filtros');

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      const filtros = this.filtros().nativeElement;
      let antes = scrollY;
      const alDesplazar = () => {
        const avance = scrollY - antes;
        if (Math.abs(avance) < 6) return; // temblor del dedo
        antes = scrollY;
        // solo cuando ya van pegados a la cabecera; en su sitio, al inicio de la lista, siempre se ven
        filtros.classList.toggle('guardados', avance > 0 && filtros.previousElementSibling!.getBoundingClientRect().bottom < 0);
      };
      addEventListener('scroll', alDesplazar, { passive: true });
      destruir.onDestroy(() => removeEventListener('scroll', alDesplazar));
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
    });
  }

  /**
   * Tarjeta que se está abriendo: solo ella lleva `view-transition-name` (con 25 nombres el navegador fotografiaba
   * todas las prendas en cada cambio de página).
   */
  protected readonly transicion = signal<string | null>(null);

  /** Colores de cada prenda: la tarjeta los descarga al quedar a la vista. */
  protected readonly hexes = new Map(this.catalogo.productos.map((p) => [p.slug, p.colores.map((c) => c.hex)]));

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
