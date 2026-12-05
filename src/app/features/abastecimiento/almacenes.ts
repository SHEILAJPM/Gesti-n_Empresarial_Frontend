import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { AuthService } from '../../core/auth/auth.service';
import { Almacen, SedeDetalle } from '../../core/models';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { Icon } from '../../shared/icon';
import { Panel } from '../../shared/panel';

/* Almacenes: el stock se lleva por almacén; las ventas y las compras eligen de cuál sale o a cuál entra */
@Component({
  selector: 'app-almacenes',
  imports: [ReactiveFormsModule, PageHeader, Icon, Panel, Vacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pila">
      <app-page-header seccion="Abastecimiento" titulo="Almacenes" descripcion="El stock se controla por almacén. El principal es el que se usa por defecto.">
        @if (puedeEditar) { <button type="button" class="btn btn-primario" (click)="abrir(null)"><app-icon name="mas" [size]="17" /> Nuevo almacén</button> }
      </app-page-header>
      <article class="card entrada">
        @if (almacenes().length) {
          <div class="tabla-contenedor">
            <table class="tabla">
              <thead><tr><th>Código</th><th>Almacén</th><th>Sede</th><th class="right">Productos con stock</th><th>Estado</th><th class="right"></th></tr></thead>
              <tbody>
                @for (a of almacenes(); track a.id) {
                  <tr [style.opacity]="a.activo ? 1 : 0.6">
                    <td class="num"><strong>{{ a.codigo }}</strong></td>
                    <td>{{ a.nombre }} @if (a.principal) { <span class="badge badge-info">principal</span> }
                      <small class="muted" style="display: block">{{ a.direccion || '—' }}</small></td>
                    <td>{{ nombreSede(a.sedeId) }}</td>
                    <td class="right num">{{ a.productosConStock }}</td>
                    <td><span class="badge punto" [class.badge-exito]="a.activo">{{ a.activo ? 'Activo' : 'Inactivo' }}</span></td>
                    <td class="right">
                      @if (puedeEditar) {
                        <div class="acciones" style="opacity: 1">
                          <button type="button" class="btn btn-sm" (click)="abrir(a)"><app-icon name="editar" [size]="14" /> Editar</button>
                          @if (!a.principal) { <button type="button" class="btn btn-sm btn-fantasma" (click)="cambiarEstado(a)">{{ a.activo ? 'Desactivar' : 'Activar' }}</button> }
                        </div>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <app-vacio icono="edificio" titulo="Sin almacenes" texto="Crea el primer almacén." /> }
      </article>
    </div>

    <app-panel [abierto]="panel()" (cerrar)="panel.set(false)" etiqueta="Almacenes" [titulo]="editando() ? 'Editar almacén' : 'Nuevo almacén'">
      <form id="f-alm" class="form-grid" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div class="campo"><label for="al-c">Código</label><input id="al-c" class="control" maxlength="20" formControlName="codigo" placeholder="ALM-02"
          (input)="form.controls.codigo.setValue($any($event.target).value.toUpperCase())" /></div>
        <div class="campo"><label for="al-n">Nombre</label><input id="al-n" class="control" maxlength="100" formControlName="nombre" /></div>
        <div class="campo completo"><label for="al-d">Dirección</label><input id="al-d" class="control" maxlength="200" formControlName="direccion" /></div>
        <div class="campo completo"><label for="al-s">Sede</label>
          <select id="al-s" class="control" formControlName="sedeId">
            <option [ngValue]="null">Sin sede</option>
            @for (s of sedes(); track s.id) { <option [ngValue]="s.id">{{ s.nombre }}</option> }
          </select></div>
      </form>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="panel.set(false)">Cancelar</button>
        <button type="submit" form="f-alm" class="btn btn-primario" [disabled]="guardando()">Guardar</button>
      </ng-container>
    </app-panel>
  `
})
export class Almacenes {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  protected readonly puedeEditar = this.auth.puede('almacenes.editar');
  protected readonly almacenes = signal<Almacen[]>([]);
  protected readonly sedes = signal<SedeDetalle[]>([]);
  protected readonly panel = signal(false);
  protected readonly editando = signal<Almacen | null>(null);
  protected readonly guardando = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    codigo: ['', [Validators.required, Validators.pattern(/^[A-Z0-9-]{2,20}$/)]],
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    direccion: [''],
    sedeId: [null as number | null]
  });

  constructor() {
    this.cargar();
    if (this.auth.puede('sedes.ver')) this.api.sedes.listar().subscribe({ next: (l) => this.sedes.set(l), error: () => undefined });
  }

  protected nombreSede(id: number | null): string {
    return id ? (this.sedes().find((s) => s.id === id)?.nombre ?? `Sede ${id}`) : '—';
  }

  private cargar(): void {
    this.api.almacenes.listar().subscribe({ next: (l) => this.almacenes.set(l), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected abrir(a: Almacen | null): void {
    this.editando.set(a);
    this.form.reset(a ? { codigo: a.codigo, nombre: a.nombre, direccion: a.direccion ?? '', sedeId: a.sedeId } : undefined);
    this.panel.set(true);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Código de 2 a 20 letras mayúsculas, números o guiones, y un nombre.');
      return;
    }
    const v = this.form.getRawValue();
    const datos = { ...v, direccion: v.direccion.trim() || null };
    const a = this.editando();
    this.guardando.set(true);
    (a ? this.api.almacenes.actualizar(a.id, datos) : this.api.almacenes.crear(datos)).subscribe({
      next: () => {
        this.toast.exito('Almacén guardado.');
        this.panel.set(false);
        this.guardando.set(false);
        this.cargar();
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.guardando.set(false);
      }
    });
  }

  protected cambiarEstado(a: Almacen): void {
    this.api.almacenes.cambiarEstado(a.id, !a.activo).subscribe({ next: () => this.cargar(), error: (e) => this.toast.error(mensajeDeError(e)) });
  }
}
