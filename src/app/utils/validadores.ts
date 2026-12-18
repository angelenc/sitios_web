import { AbstractControl, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { DatosCliente } from '../models/pedido.model';

/**
 * Límites de los datos del cliente (el servidor aplica los mismos en Cliente.java).
 * El nombre admite hasta 200 caracteres, el correo hasta 100 y la dirección de envío hasta 500.
 */
export const MIN_NOMBRE = 3;
export const MAX_NOMBRE = 200;
export const MAX_CORREO = 100;
export const MIN_DIRECCION = 8;
export const MAX_DIRECCION = 500;

const LETRAS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';

/** Nombre: solo letras (mayúsculas, minúsculas y acentos) separadas por espacios. */
const NOMBRE = new RegExp(`^\\s*[${LETRAS}]+(?: +[${LETRAS}]+)*\\s*$`);
/** Lo que no se deja teclear en el nombre: todo menos letras y espacios (números, símbolos, flechas…). */
export const NO_NOMBRE = new RegExp(`[^${LETRAS} ]`, 'g');
/**
 * Lo que no se deja teclear en el correo: se permiten letras (también con acentos, para el nombre entre comillas),
 * números, . _ + - @ comillas y flechas < >.
 */
export const NO_CORREO = new RegExp(`[^${LETRAS}0-9._+@"<> -]`, 'g'); // el guion va al final: así no forma un rango

const CORREO = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/**
 * El correo puede escribirse como `correo@dominio.com`, `<correo@dominio.com>` o `"Nombre" <correo@dominio.com>`.
 * Lo que se guarda y se envía es solo la dirección.
 */
export function normalizarCorreo(valor: string): string {
  const texto = valor.trim();
  const entreFlechas = texto.match(/<([^<>]*)>\s*$/);
  return (entreFlechas ? entreFlechas[1] : texto).trim().replace(/^"+|"+$/g, '').trim();
}

/** Nombre sin espacios sobrantes (lo que se guarda y se envía). */
export function limpiarNombre(valor: string): string {
  return valor.trim().replace(/ +/g, ' ');
}

export const validarNombre: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v = String(c.value ?? '');
  if (!v.trim()) return null; // lo cubre `required`
  if (!NOMBRE.test(v)) return { soloLetras: true };
  const largo = limpiarNombre(v).length;
  if (largo < MIN_NOMBRE) return { nombreCorto: true };
  if (largo > MAX_NOMBRE) return { nombreLargo: true };
  return null;
};

export const validarCorreo: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v = String(c.value ?? '');
  if (!v.trim()) return null;
  if (v.length > MAX_CORREO) return { correoLargo: true };
  const direccion = normalizarCorreo(v);
  return direccion.length <= MAX_CORREO && CORREO.test(direccion) ? null : { correo: true };
};

export const validarDireccion: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v = String(c.value ?? '').trim();
  if (!v) return null;
  if (v.length < MIN_DIRECCION) return { direccionCorta: true };
  if (v.length > MAX_DIRECCION) return { direccionLarga: true };
  return null;
};

/** Texto de error de cada campo, o null si no hay. Los mensajes de «campo vacío» se mantienen como antes. */
export function mensajeNombre(c: AbstractControl): string | null {
  if (c.hasError('required') || c.hasError('nombreCorto')) return `Escribe tu nombre (mínimo ${MIN_NOMBRE} letras).`;
  if (c.hasError('soloLetras')) return 'Solo letras, con o sin acentos y espacios entre palabras: sin números ni símbolos.';
  if (c.hasError('nombreLargo')) return `El nombre admite hasta ${MAX_NOMBRE} caracteres.`;
  return null;
}

export function mensajeCorreo(c: AbstractControl): string | null {
  if (c.hasError('correoLargo')) return `El correo admite hasta ${MAX_CORREO} caracteres.`;
  if (c.hasError('required') || c.hasError('correo')) return 'Escribe un correo válido.';
  return null;
}

export function mensajeDireccion(c: AbstractControl): string | null {
  if (c.hasError('direccionLarga')) return `La dirección admite hasta ${MAX_DIRECCION} caracteres.`;
  if (c.hasError('required') || c.hasError('direccionCorta')) return `La dirección debe tener al menos ${MIN_DIRECCION} caracteres.`;
  return null;
}

/** Los tres datos del cliente como un formulario con sus validaciones (los comparten la ficha, el carrito y Clientes). */
export type FormCliente = FormGroup<{
  nombre: FormControl<string>;
  correo: FormControl<string>;
  direccion: FormControl<string>;
}>;

export function crearFormCliente(): FormCliente {
  const campo = (validador: ValidatorFn) => new FormControl('', { nonNullable: true, validators: [Validators.required, validador] });
  return new FormGroup({ nombre: campo(validarNombre), correo: campo(validarCorreo), direccion: campo(validarDireccion) });
}

/** Lo que se guarda y se envía: nombre sin espacios sobrantes, solo la dirección del correo y la dirección recortada. */
export function datosDeCliente(form: FormCliente): DatosCliente {
  const v = form.getRawValue();
  return { nombre: limpiarNombre(v.nombre), correo: normalizarCorreo(v.correo), direccion: v.direccion.trim() };
}
