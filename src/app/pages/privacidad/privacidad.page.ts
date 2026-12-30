import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Aviso de privacidad integral (art. 15 de la LFPDPPP). Si cambia qué datos se guardan, hay que cambiarlo aquí. */
@Component({
  selector: 'app-privacidad',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './privacidad.page.html',
  styleUrl: './privacidad.page.scss',
})
export class PrivacidadPage {
  /** Datos del negocio que exige la ley. PENDIENTE: completarlos antes de publicar. */
  protected readonly responsable = {
    nombre: '[Nombre o razón social por completar]',
    domicilio: '[Domicilio por completar]',
    correo: '[Correo de contacto por completar]',
  };
  protected readonly actualizado = '29 de diciembre de 2026';
}
