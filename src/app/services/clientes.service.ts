import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Cliente, Cotizacion, DatosCliente, PedidoApi, RespuestaPedido, TipoSolicitud } from '../models/pedido.model';
import { API, CORREO_PRUEBA } from '../utils/api';
import { unirTalla } from '../utils/tallas';

const CLAVE_SESION = 'uni-equipo';

interface Sesion {
  token: string;
  vence: string;
}

/** La sesión guardada, si sigue vigente. Lo que no lo sea (incluido el formato viejo, que llevaba la clave) se borra. */
function sesionGuardada(): Sesion | null {
  try {
    const sesion = JSON.parse(sessionStorage.getItem(CLAVE_SESION) ?? 'null') as Sesion | null;
    if (sesion && Date.parse(sesion.vence) > Date.now()) return sesion;
  } catch {
    // no era JSON
  }
  sessionStorage.removeItem(CLAVE_SESION);
  return null;
}

const numero = (id: number, tipo: TipoSolicitud = 'cotizacion') => `${tipo === 'pedido' ? 'PED' : 'COT'}-${String(id).padStart(4, '0')}`;
const noAutorizado = (e: unknown) => e instanceof HttpErrorResponse && e.status === 401;

@Injectable({ providedIn: 'root' })
export class ClientesService {
  private readonly http = inject(HttpClient);

  /** Token del equipo (nunca la clave); vive solo en esta pestaña (sessionStorage) y se borra al cerrar sesión. */
  private sesion = sesionGuardada();

  private readonly _clientes = signal<Cliente[]>([]);
  readonly clientes = this._clientes.asReadonly();
  readonly cotizaciones = signal<Cotizacion[]>([]);
  readonly autenticado = signal(this.sesion !== null);
  /** Verdadero si la API no respondió. */
  readonly sinConexion = signal(false);

  constructor() {
    if (this.sesion) {
      this.cargar().catch((e) => (noAutorizado(e) ? this.olvidar() : this.sinConexion.set(true)));
    }
  }

  /** Devuelve false si el usuario o la clave no son correctos. */
  async iniciarSesion(usuario: string, clave: string): Promise<boolean> {
    try {
      this.sesion = await firstValueFrom(this.http.post<Sesion>(`${API}/equipo/sesion`, { usuario, clave }));
      await this.cargar();
    } catch (e) {
      this.sesion = null;
      if (noAutorizado(e)) return false;
      throw e;
    }
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify(this.sesion));
    this.sinConexion.set(false);
    this.autenticado.set(true);
    return true;
  }

  salir(): void {
    // Si el servidor no responde, la sesión se olvida aquí igual y allá vence sola.
    this.http.post(`${API}/equipo/salir`, null, { headers: this.cabeceras }).subscribe({ error: () => {} });
    this.olvidar();
  }

  private olvidar(): void {
    sessionStorage.removeItem(CLAVE_SESION);
    this.sesion = null;
    this._clientes.set([]);
    this.cotizaciones.set([]);
    this.autenticado.set(false);
  }

  private get cabeceras(): HttpHeaders {
    return new HttpHeaders(this.sesion ? { Authorization: `Bearer ${this.sesion.token}` } : {});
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
        talla: unirTalla(p.talla?.nombre ?? '', p.tamano?.nombre ?? ''),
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
      if (noAutorizado(e)) this.olvidar();
      throw e;
    }
  }

  cotizacionesDe(correo: string): number {
    return this.cotizaciones().filter((c) => c.cliente.correo === correo).length;
  }

  /** Envía la solicitud (pública, sin clave). La API guarda una línea por color y manda el correo. */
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
