import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../services/catalogo.service';

/** Para cambiar un cartel basta tocar aquí: la prenda, su fondo (clase) y las letras de atrás, una por renglón. */
const CARTELES = [
  { slug: 'chamarra-impala', fondo: 'piedra', arriba: 'Chamarra', letras: ['IMPALA', 'IMPALA'] },
  { slug: 'camisa-elegant', fondo: 'cielo partido', arriba: 'Camisa', letras: ['OX-', 'FORD'] },
  { slug: 'polo-storm', fondo: 'pavo', arriba: 'Playera polo', letras: ['STORM', 'STORM', 'STORM'] },
  { slug: 'gorra-albein', fondo: 'noche', arriba: 'Gorra', letras: ['ALBEIN', 'ALBEIN'] },
  { slug: 'camisola-hoont', fondo: 'cielo partido', arriba: 'Camisola', letras: ['TRA-', 'BAJO'] },
] as const;

/** El hilo de oro del fondo, con dos rizos como los de una letra capitular. En el lienzo de 1440 × 680 de la plantilla. */
const HILO =
  'M-60 610 C60 690 190 690 262 640 C340 585 270 470 330 330 C380 214 520 150 690 146 C820 143 930 150 985 104 C1022 72 1000 24 958 26 ' +
  'C916 28 906 78 944 104 C1000 142 1100 128 1180 140 C1300 158 1400 220 1398 360 C1396 480 1310 560 1322 622 C1330 664 1386 664 1390 624 ' +
  'C1394 588 1346 584 1330 612 C1306 652 1380 700 1520 610';

/** Carteles verticales con una prenda del catálogo delante de letras enormes. Cada uno lleva a su ficha. */
@Component({
  selector: 'app-carteles',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carteles.component.html',
  styleUrl: './carteles.component.scss',
})
export class CartelesComponent {
  private readonly catalogo = inject(CatalogoService);
  protected readonly hilo = HILO;
  /** El hilo solo corre con la sección en pantalla: fuera de ella no gasta. */
  protected readonly aLaVista = signal(false);

  protected readonly carteles = CARTELES.flatMap((c) => {
    const prenda = this.catalogo.porSlug(c.slug);
    return prenda ? [{ ...c, prenda, nombre: prenda.nombre.split(' ').at(-1), bordados: prenda.bordados ?? 1 }] : [];
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      const visible = new IntersectionObserver(([e]) => this.aLaVista.set(e.isIntersecting));
      visible.observe(host.firstElementChild!);
      destruir.onDestroy(() => visible.disconnect());
    });
  }
}
