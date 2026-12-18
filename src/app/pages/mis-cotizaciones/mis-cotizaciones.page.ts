import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { LineaCotizacion, TipoSolicitud } from '../../models/pedido.model';
import { API, CORREO_PRUEBA } from '../../utils/api';
import { detalleLineas } from '../../utils/colores';

interface MiCotizacion {
  id: number;
  tipo: TipoSolicitud;
  producto: string;
  talla: string;
  piezas: number;
  total: number | null;
  fecha: string;
  lineas: LineaCotizacion[];
}

/**
 * Panel público «Clientes»: el cliente escribe su correo, recibe un código de 6 dígitos y ve solo sus cotizaciones y pedidos.
 * Nada se guarda en el navegador: al salir o recargar hay que pedir otro código.
 */
@Component({
  selector: 'app-mis-cotizaciones',
  imports: [ReactiveFormsModule, DatePipe, CurrencyPipe],
  templateUrl: './mis-cotizaciones.page.html',
  styleUrls: ['../clientes/clientes.page.scss', './mis-cotizaciones.page.scss'],
})
export class MisCotizacionesPage {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);

  protected readonly detalleLineas = detalleLineas;
  protected readonly destino = CORREO_PRUEBA;
  protected readonly paso = signal<'correo' | 'codigo' | 'lista'>('correo');
  protected readonly ocupado = signal(false);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly nombre = signal('');
  protected readonly cotizaciones = signal<MiCotizacion[]>([]);

  protected readonly formCorreo = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
  });
  protected readonly formCodigo = this.fb.nonNullable.group({
    codigo: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  protected numero(c: MiCotizacion): string {
    return `${c.tipo === 'pedido' ? 'PED' : 'COT'}-${String(c.id).padStart(4, '0')}`;
  }

  protected async pedirCodigo(): Promise<void> {
    if (this.formCorreo.invalid) {
      this.mensaje.set('Escribe un correo válido.');
      return;
    }
    this.ocupado.set(true);
    try {
      await firstValueFrom(this.http.post(`${API}/mis-cotizaciones/codigo`, this.formCorreo.getRawValue()));
      this.mensaje.set(null);
      this.paso.set('codigo');
    } catch {
      this.mensaje.set('No hay conexión con el servidor. Inténtalo de nuevo.');
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async ver(): Promise<void> {
    if (this.formCodigo.invalid) {
      this.mensaje.set('El código tiene 6 dígitos.');
      return;
    }
    this.ocupado.set(true);
    try {
      const r = await firstValueFrom(
        this.http.post<{ nombre: string; cotizaciones: MiCotizacion[] }>(`${API}/mis-cotizaciones`, {
          ...this.formCorreo.getRawValue(),
          ...this.formCodigo.getRawValue(),
        }),
      );
      this.nombre.set(r.nombre);
      this.cotizaciones.set(r.cotizaciones);
      this.mensaje.set(null);
      this.paso.set('lista');
    } catch (e) {
      this.mensaje.set(
        e instanceof HttpErrorResponse && e.status === 401
          ? 'Código incorrecto o vencido. Revisa tu correo o pide uno nuevo.'
          : 'No hay conexión con el servidor. Inténtalo de nuevo.',
      );
    } finally {
      this.ocupado.set(false);
    }
  }

  protected salir(): void {
    this.formCodigo.reset();
    this.cotizaciones.set([]);
    this.nombre.set('');
    this.mensaje.set(null);
    this.paso.set('correo');
  }
}
