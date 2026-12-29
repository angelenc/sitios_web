import { Component, inject, computed, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CamposClienteComponent } from '../../components/campos-cliente/campos-cliente.component';
import { ClientesService } from '../../services/clientes.service';
import { mensajeDeError } from '../../utils/api';
import { normalizar, valor } from '../../utils/texto';
import { crearFormCliente, datosDeCliente } from '../../utils/validadores';

@Component({
  selector: 'app-clientes',
  imports: [ReactiveFormsModule, CamposClienteComponent],
  templateUrl: './clientes.page.html',
  styleUrl: './clientes.page.scss',
})
export class ClientesPage {
  private readonly svc = inject(ClientesService);
  private readonly fb = inject(FormBuilder);

  protected readonly valor = valor;
  protected readonly busqueda = signal('');
  protected readonly guardado = signal<string | null>(null);
  protected readonly fallo = signal(false);
  protected readonly autenticado = this.svc.autenticado;
  protected readonly mensajeAcceso = signal<string | null>(null);
  protected readonly acceso = this.fb.nonNullable.group({
    usuario: ['', Validators.required],
    clave: ['', Validators.required],
  });
  protected readonly sinConexion = this.svc.sinConexion;
  protected readonly intentado = signal(false);

  protected readonly lista = computed(() => {
    const termino = normalizar(this.busqueda());
    return this.svc
      .clientes()
      .filter((c) => normalizar(`${c.nombre} ${c.correo} ${c.direccion}`).includes(termino));
  });

  protected readonly form = crearFormCliente();

  protected cotizacionesDe(correo: string): number {
    return this.svc.cotizacionesDe(correo);
  }

  protected async entrar(): Promise<void> {
    if (this.acceso.invalid) {
      this.mensajeAcceso.set('Escribe el usuario y la clave.');
      return;
    }
    const { usuario, clave } = this.acceso.getRawValue();
    try {
      const entro = await this.svc.iniciarSesion(usuario, clave);
      this.mensajeAcceso.set(entro ? null : 'Usuario o clave incorrectos.');
      if (entro) this.acceso.reset();
    } catch (e) {
      this.mensajeAcceso.set(mensajeDeError(e));
    }
  }

  protected salir(): void {
    this.svc.salir();
  }

  protected async guardar(): Promise<void> {
    this.intentado.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    try {
      const cliente = await this.svc.agregar(datosDeCliente(this.form));
      this.guardado.set(cliente.nombre);
      this.fallo.set(false);
    } catch {
      this.guardado.set(null);
      this.fallo.set(true);
      return;
    }
    this.form.reset();
    this.intentado.set(false);
  }
}
