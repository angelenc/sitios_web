import { Injectable, signal } from '@angular/core';

export const CORREO_SERVICIO = 'servicio@minet.example';

export interface DatosCliente {
  nombre: string;
  correo: string;
  direccion: string;
}

export interface Cliente extends DatosCliente {
  id: number;
}

export interface Cotizacion {
  id: string;
  producto: string;
  color: string;
  talla: string;
  cliente: DatosCliente;
  copiaA: string;
  fecha: Date;
}

@Injectable({ providedIn: 'root' })
export class ClientesService {
  private siguienteId = 3;
  private siguienteCotizacion = 1;

  // Datos de prueba
  private readonly _clientes = signal<Cliente[]>([
    { id: 1, nombre: 'Ana Torres', correo: 'ana.torres@correo.example', direccion: 'Av. Reforma 120, CDMX' },
    { id: 2, nombre: 'Luis Medina', correo: 'luis.medina@correo.example', direccion: 'Calle Juárez 45, Puebla' },
  ]);
  readonly clientes = this._clientes.asReadonly();

  readonly cotizaciones = signal<Cotizacion[]>([]);

  agregar(datos: DatosCliente): Cliente {
    const cliente: Cliente = { id: this.siguienteId++, ...datos };
    this._clientes.update((lista) => [...lista, cliente]);
    return cliente;
  }

  cotizacionesDe(correo: string): number {
    return this.cotizaciones().filter((c) => c.cliente.correo === correo).length;
  }

  /** Registra la cotización y, si el cliente es nuevo, lo agrega a la sección de clientes. */
  async cotizar(datos: Omit<Cotizacion, 'id' | 'copiaA' | 'fecha'>): Promise<Cotizacion> {
    // TODO: sustituir por POST /api/cotizaciones cuando exista el backend (JPA).
    await new Promise((resolver) => setTimeout(resolver, 900));

    const existe = this._clientes().some((c) => c.correo === datos.cliente.correo);
    if (!existe) this.agregar(datos.cliente);

    const cotizacion: Cotizacion = {
      ...datos,
      id: `COT-${String(this.siguienteCotizacion++).padStart(4, '0')}`,
      copiaA: CORREO_SERVICIO,
      fecha: new Date(),
    };
    this.cotizaciones.update((lista) => [cotizacion, ...lista]);
    return cotizacion;
  }
}
