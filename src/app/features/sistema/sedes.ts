import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { AuthService } from '../../core/auth/auth.service';
import { SedeDetalle } from '../../core/models';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { Icon } from '../../shared/icon';
import { Mapa } from '../../shared/mapa';
import { Panel } from '../../shared/panel';

/* Varias sedes: cada trabajador marca asistencia en la suya, con su horario y tolerancia */
@Component({
  selector: 'app-sedes',
  imports: [ReactiveFormsModule, PageHeader, Icon, Panel, Vacio, Mapa],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pila">
      <app-page-header seccion="Sistema" titulo="Sedes"
        descripcion="Cada sede tiene su ubicación, radio para marcar asistencia y horario. El trabajador marca en la sede de su ficha.">
        @if (puedeEditar) { <button type="button" class="btn btn-primario" (click)="abrir(null)"><app-icon name="mas" [size]="17" /> Nueva sede</button> }
      </app-page-header>
      <article class="card entrada">
        @if (sedes().length) {
          <div class="tabla-contenedor">
            <table class="tabla">
              <thead><tr><th>Sede</th><th>Ubicación</th><th class="right">Radio</th><th>Horario</th><th>Estado</th><th class="right"></th></tr></thead>
              <tbody>
                @for (s of sedes(); track s.id) {
                  <tr [style.opacity]="s.activa ? 1 : 0.6">
                    <td><strong>{{ s.nombre }}</strong><small class="muted" style="display: block">{{ s.direccion || '—' }}</small></td>
                    <td class="num nowrap">{{ s.latitud }}, {{ s.longitud }}</td>
                    <td class="right num">{{ s.radioMetros }} m</td>
                    <td class="nowrap">{{ hora(s.horaEntrada) }} – {{ hora(s.horaSalida) }} · {{ s.toleranciaMinutos }} min</td>
                    <td><span class="badge punto" [class.badge-exito]="s.activa">{{ s.activa ? 'Activa' : 'Inactiva' }}</span></td>
                    <td class="right">
                      @if (puedeEditar) {
                        <div class="acciones" style="opacity: 1">
                          <button type="button" class="btn btn-sm" (click)="abrir(s)"><app-icon name="editar" [size]="14" /> Editar</button>
                          <button type="button" class="btn btn-sm btn-fantasma" (click)="cambiarEstado(s)">{{ s.activa ? 'Desactivar' : 'Activar' }}</button>
                        </div>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <app-vacio icono="edificio" titulo="Sin sedes" texto="Crea la primera sede de la empresa." /> }
      </article>
    </div>

    <app-panel [abierto]="panel()" (cerrar)="panel.set(false)" etiqueta="Sedes" [titulo]="editando() ? 'Editar sede' : 'Nueva sede'"
      descripcion="Haz clic en el mapa sobre la entrada de la sede.">
      <form id="f-sede" class="form-grid" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div class="campo completo"><label for="se-n">Nombre</label><input id="se-n" class="control" maxlength="100" formControlName="nombre" /></div>
        <div class="campo completo"><label for="se-d">Dirección</label><input id="se-d" class="control" maxlength="200" formControlName="direccion" /></div>
        <div class="completo">
          <app-mapa [centro]="{ lat: +form.controls.latitud.value, lng: +form.controls.longitud.value }" [radio]="+form.controls.radioMetros.value"
            [posicion]="null" [editable]="true" (elegir)="form.patchValue({ latitud: +$event.lat.toFixed(6), longitud: +$event.lng.toFixed(6) })" />
        </div>
        <div class="campo"><label for="se-lat">Latitud</label><input id="se-lat" type="number" step="0.000001" class="control" formControlName="latitud" /></div>
        <div class="campo"><label for="se-lng">Longitud</label><input id="se-lng" type="number" step="0.000001" class="control" formControlName="longitud" /></div>
        <div class="campo"><label for="se-r">Radio (m)</label><input id="se-r" type="number" min="5" max="1000" class="control" formControlName="radioMetros" /></div>
        <div class="campo"><label for="se-p">Precisión GPS máxima (m)</label><input id="se-p" type="number" min="5" max="500" class="control" formControlName="precisionMaxima" /></div>
        <div class="campo"><label for="se-e">Entrada</label><input id="se-e" type="time" class="control" formControlName="horaEntrada" /></div>
        <div class="campo"><label for="se-s">Salida</label><input id="se-s" type="time" class="control" formControlName="horaSalida" /></div>
        <div class="campo"><label for="se-t">Tolerancia (min)</label><input id="se-t" type="number" min="0" max="120" class="control" formControlName="toleranciaMinutos" /></div>
      </form>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="panel.set(false)">Cancelar</button>
        <button type="submit" form="f-sede" class="btn btn-primario" [disabled]="guardando()">Guardar</button>
      </ng-container>
    </app-panel>
  `
})
export class Sedes {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly puedeEditar = inject(AuthService).puede('sedes.editar');
  protected readonly sedes = signal<SedeDetalle[]>([]);
  protected readonly panel = signal(false);
  protected readonly editando = signal<SedeDetalle | null>(null);
  protected readonly guardando = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    direccion: [''],
    latitud: [-12.046374, Validators.required],
    longitud: [-77.042793, Validators.required],
    radioMetros: [50, [Validators.required, Validators.min(5), Validators.max(1000)]],
    precisionMaxima: [100, [Validators.required, Validators.min(5), Validators.max(500)]],
    horaEntrada: ['08:00'],
    horaSalida: ['17:00'],
    toleranciaMinutos: [10, [Validators.min(0), Validators.max(120)]]
  });

  constructor() {
    this.cargar();
  }

  protected hora(h: string | null): string {
    return h ? h.slice(0, 5) : '—';
  }

  private cargar(): void {
    this.api.sedes.listar().subscribe({ next: (l) => this.sedes.set(l), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected abrir(s: SedeDetalle | null): void {
    this.editando.set(s);
    this.form.reset(s ? { nombre: s.nombre, direccion: s.direccion ?? '', latitud: s.latitud, longitud: s.longitud, radioMetros: s.radioMetros,
      precisionMaxima: s.precisionMaxima, horaEntrada: this.hora(s.horaEntrada), horaSalida: this.hora(s.horaSalida),
      toleranciaMinutos: s.toleranciaMinutos ?? 10 } : undefined);
    this.panel.set(true);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Revisa el nombre, la ubicación, el radio (5 a 1000 m) y la precisión.');
      return;
    }
    const v = this.form.getRawValue();
    const datos = { ...v, direccion: v.direccion.trim() || null, latitud: +v.latitud, longitud: +v.longitud,
      horaEntrada: v.horaEntrada || null, horaSalida: v.horaSalida || null };
    const s = this.editando();
    this.guardando.set(true);
    (s ? this.api.sedes.actualizar(s.id, datos) : this.api.sedes.crear(datos)).subscribe({
      next: () => {
        this.toast.exito('Sede guardada.');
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

  protected cambiarEstado(s: SedeDetalle): void {
    this.api.sedes.cambiarEstado(s.id, !s.activa).subscribe({ next: () => this.cargar(), error: (e) => this.toast.error(mensajeDeError(e)) });
  }
}
