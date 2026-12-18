import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Cliente, Cotizacion, DatosCliente, PedidoApi, RespuestaPedido, TipoSolicitud } from '../models/pedido.model';
import { API, CORREO_PRUEBA } from '../utils/api';

const CLAVE_SESION = 'uni-equipo';

const numero = (id: number, tipo: TipoSolicitud = 'cotizacion') => `${tipo === 'pedido' ? 'PED' : 'COT'}-${String(id).padStart(4, '0')}`;
const noAutorizado = (e: unknown) => e instanceof HttpErrorResponse && e.status === 401;

@Injectable({ providedIn: 'root' })
export class ClientesService {
  private readonly http = inject(HttpClient);

  /** Cabecera "Basic …" del equipo; vive solo en esta pestaña (sessionStorage) y se borra al cerrar sesión. */
  private acceso: string | null = sessionStorage.getItem(CLAVE_SESION);

  private readonly _clientes = signal<Cliente[]>([]);
  readonly clientes = this._clientes.asReadonly();
  readonly cotizaciones = signal<Cotizacion[]>([]);
  readonly autenticado = signal(this.acceso !== null);
  /** Verdadero si la API no respondió. */
  readonly sinConexion = signal(false);

  constructor() {
    if (this.acceso) {
      this.cargar().catch((e) => (noAutorizado(e) ? this.salir() : this.sinConexion.set(true)));
    }
  }

  /** Devuelve false si el usuario o la clave no son correctos. */
  async iniciarSesion(usuario: string, clave: string): Promise<boolean> {
    this.acceso = `Basic ${btoa(`${usuario}:${clave}`)}`;
    try {
      await this.cargar();
    } catch (e) {
      this.acceso = null;
      if (noAutorizado(e)) return false;
      throw e;
    }
    sessionStorage.setItem(CLAVE_SESION, this.acceso);
    this.sinConexion.set(false);
    this.autenticado.set(true);
    return true;
  }

  salir(): void {
    sessionStorage.removeItem(CLAVE_SESION);
    this.acceso = null;
    this._clientes.set([]);
    this.cotizaciones.set([]);
    this.autenticado.set(false);
  }

  private get cabeceras(): HttpHeaders {
    return new HttpHeaders({ Authorization: this.acceso ?? '' });
  }

  private async cargar(): Promise<void> {
    const headers = this.cabeceras;
    const [clientes, pedidos] = await Promise.all([
      firstValueFrom(this.http.get<Cliente[]>(`${API}/clientes`, { headers })),
      firstValueFrom(this.http.get<PedidoApi[]>(`${API}/pedidos`, { headers })),
    ]);
    this._clientes.set(clientes);
    this.cotizaciones.set(this.agrupar(pedidos));
  }

  /** Una cotización por solicitud: las líneas (una por color) que comparten número se juntan. */
  private agrupar(pedidos: PedidoApi[]): Cotizacion[] {
    const grupos = new Map<number, PedidoApi[]>();
    for (const p of pedidos) grupos.set(p.cotizacion ?? p.id, [...(grupos.get(p.cotizacion ?? p.id) ?? []), p]);
    return [...grupos].map(([id, lineas]) => {
      const p = lineas[0];
      const piezas = lineas.reduce((n, l) => n + (l.cantidad ?? 1), 0);
      const tipo = p.tipo ?? 'cotizacion';
      return {
        id: numero(id, tipo),
        tipo,
        producto: p.producto.nombre,
        talla: p.talla.nombre,
        lineas: lineas.map((l) => ({ color: l.color.nombre, cantidad: l.cantidad ?? 1 })),
        cantidad: piezas,
        total: p.precioUnitario == null ? null : p.precioUnitario * piezas,
        cliente: p.cliente,
        enviadoA: CORREO_PRUEBA,
        correoEnviado: true,
        fecha: new Date(p.fecha),
      };
    });
  }

  async agregar(datos: DatosCliente): Promise<Cliente> {
    try {
      const cliente = await firstValueFrom(
        this.http.post<Cliente>(`${API}/clientes`, datos, { headers: this.cabeceras }),
      );
      this._clientes.update((lista) => (lista.some((c) => c.id === cliente.id) ? lista : [...lista, cliente]));
      return cliente;
    } catch (e) {
      if (noAutorizado(e)) this.salir();
      throw e;
    }
  }

  cotizacionesDe(correo: string): number {
    return this.cotizaciones().filter((c) => c.cliente.correo === correo).length;
  }

  /** Envía la solicitud (pública, sin clave). La API guarda una línea por color y manda el correo (hoy, al correo de prueba). */
  async cotizar(
    datos: Pick<Cotizacion, 'tipo' | 'producto' | 'talla' | 'lineas' | 'cliente'> & { slug: string },
  ): Promise<Cotizacion> {
    const r = await firstValueFrom(
      this.http.post<RespuestaPedido>(`${API}/pedidos`, {
        producto: datos.slug,
        tipo: datos.tipo,
        talla: datos.talla,
        lineas: datos.lineas,
        cliente: datos.cliente,
      }),
    );
    return {
      id: numero(r.id, datos.tipo),
      tipo: datos.tipo,
      producto: r.producto,
      talla: r.talla,
      lineas: r.lineas,
      cantidad: r.cantidad,
      total: r.total,
      cliente: datos.cliente,
      enviadoA: CORREO_PRUEBA,
      correoEnviado: r.correoEnviado ?? true,
      fecha: new Date(r.fecha),
    };
  }
}
