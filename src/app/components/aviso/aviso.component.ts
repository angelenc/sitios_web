import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AvisoService } from '../../services/aviso.service';

/** Cuadro negro abajo al centro: palomita y texto verde si salió bien, cruz y texto rojo si falló. Muestra el aviso de `AvisoService`. */
@Component({
  selector: 'app-aviso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aviso.component.html',
  styleUrl: './aviso.component.scss',
})
export class AvisoComponent {
  protected readonly servicio = inject(AvisoService);
}
