import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../services/catalogo.service';

/**
 * Las dos prendas de la caja, izquierda y derecha: deben ser de la misma tela, porque el cartel anuncia una sola.
 * `cuello` es la abertura del escote en su recorte de 800 × 1000: la madera del gancho solo se ve ahí dentro.
 */
const PRENDAS = [
  { slug: 'polo-comand', cuello: 'M331 126 L400 131 L464 125 L452 148 L432 168 L412 181 H388 L365 170 L345 152 Z', forro: '#c6c7d1' },
  { slug: 'polo-subem', cuello: 'M325 118 H468 L455 138 L420 147 L408 165 L396 188 L386 170 L372 148 L345 143 L332 132 Z', forro: null },
];

/**
 * Cartel animado de la portada del catálogo: dos polos salen de una caja, se detienen y luego flotan.
 * La tela y sus porcentajes salen de los datos de las prendas. Todo el movimiento está en el SCSS.
 */
@Component({
  selector: 'app-caja-polos',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './caja-polos.component.html',
  styleUrl: './caja-polos.component.scss',
  host: { '[class.abierta]': 'abierta()', '[class.fuera]': '!aLaVista()' },
})
export class CajaPolosComponent {
  protected readonly prendas = PRENDAS.map((p) => ({ ...inject(CatalogoService).porSlug(p.slug)!, cuello: p.cuello, forro: p.forro }));
  /** «Tela Pique · 50% poliéster 50% algodón» → la tela y sus fibras. */
  protected readonly tela = this.prendas[0].material.split(' · ')[0].replace('Pique', 'Piqué');
  protected readonly fibras = [...this.prendas[0].material.matchAll(/(\d+%) (\S+)/g)].map(([, cuanto, fibra]) => ({ cuanto, fibra }));
  protected readonly cintas = [1, 2, 3].map(() => Array.from({ length: 5 }, () => this.tela));

  /** true desde que la caja se ve por primera vez: ahí empieza la salida. */
  protected readonly abierta = signal(false);
  protected readonly aLaVista = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      const principal = host.closest('main');
      // mientras la bienvenida tapa la página, <main> está inerte: la caja espera a que se vea
      const revisar = () => this.aLaVista() && !principal?.inert && this.abierta.set(true);
      const visible = new IntersectionObserver(
        ([e]) => {
          this.aLaVista.set(e.isIntersecting);
          revisar();
        },
        { threshold: 0.35 },
      );
      visible.observe(host);
      const destapada = new MutationObserver(revisar);
      if (principal) destapada.observe(principal, { attributes: true, attributeFilter: ['inert'] });
      destruir.onDestroy(() => {
        visible.disconnect();
        destapada.disconnect();
      });
    });
  }
}
