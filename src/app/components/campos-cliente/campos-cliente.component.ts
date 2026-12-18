import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl, ReactiveFormsModule } from '@angular/forms';
import { FiltroEntradaDirective } from '../../directives/filtro-entrada.directive';
import {
  FormCliente,
  MAX_CORREO,
  MAX_DIRECCION,
  MAX_NOMBRE,
  mensajeCorreo,
  mensajeDireccion,
  mensajeNombre,
} from '../../utils/validadores';

type Clave = keyof FormCliente['controls'];

/** Un campo del formulario del cliente: su texto, su límite y cómo se escribe su mensaje de error. */
interface Campo {
  clave: Clave;
  etiqueta: string;
  maximo: number;
  mensaje: (c: AbstractControl) => string | null;
  autocomplete: string;
  filtro?: 'nombre' | 'correo';
  area?: boolean;
}

const CAMPOS: readonly Campo[] = [
  { clave: 'nombre', etiqueta: 'Nombre completo', maximo: MAX_NOMBRE, mensaje: mensajeNombre, autocomplete: 'name', filtro: 'nombre' },
  { clave: 'correo', etiqueta: 'Correo', maximo: MAX_CORREO, mensaje: mensajeCorreo, autocomplete: 'email', filtro: 'correo' },
  { clave: 'direccion', etiqueta: 'Dirección de envío', maximo: MAX_DIRECCION, mensaje: mensajeDireccion, autocomplete: 'street-address', area: true },
];

/**
 * Nombre, correo y dirección de envío con su contador, su filtro de teclado y sus mensajes de error. Es el único lugar
 * donde se dibujan estos tres campos: la ficha, el carrito y la página de clientes lo usan.
 */
@Component({
  selector: 'app-campos-cliente',
  imports: [ReactiveFormsModule, FiltroEntradaDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campos-cliente.component.html',
  styleUrl: './campos-cliente.component.scss',
})
export class CamposClienteComponent {
  readonly form = input.required<FormCliente>();
  /** Los errores solo se muestran cuando se intentó enviar. */
  readonly mostrarErrores = input(false);

  protected readonly campos = CAMPOS;

  protected largo(clave: Clave): number {
    return this.form().controls[clave].value.length;
  }

  protected error(campo: Campo): string | null {
    const control = this.form().controls[campo.clave];
    return this.mostrarErrores() && control.invalid ? campo.mensaje(control) : null;
  }
}
