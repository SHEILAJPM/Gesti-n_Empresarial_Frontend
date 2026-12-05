import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import {
  AcuerdoVacacional, DescuentoProgramado, PeriodoVacacional, Sobretiempo, TIPOS_DESCUENTO, TipoDescuento, Trabajador
} from '../../core/models';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { descargarCsv } from '../../shared/csv';
import { colorAvatar, hoyIso, iniciales, soles } from '../../shared/formato';
import { Icon } from '../../shared/icon';
import { Panel } from '../../shared/panel';

type Pestana = 'sobretiempo' | 'descuentos' | 'reduccion';

/* RRHH registra lo que cambia la planilla del mes además de la asistencia:
   sobretiempo (D.S. 007-2002-TR), adelantos y retenciones judiciales, y reducción de vacaciones (D. Leg. 1405) */
@Component({
  selector: 'app-gestion-laboral',
  imports: [DatePipe, ReactiveFormsModule, PageHeader, Icon, Panel, Vacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pila">
      <app-page-header seccion="Recursos humanos" titulo="Gestión laboral"
        descripcion="Sobretiempo, adelantos, retenciones judiciales y reducción de vacaciones. Todo entra en la planilla del mes.">
        <button type="button" class="btn btn-primario" (click)="abrir()"><app-icon name="mas" [size]="17" /> {{ textoBoton() }}</button>
      </app-page-header>

      <article class="card entrada">
        <nav class="pestanas" aria-label="Sección">
          @for (p of pestanas; track p.id) {
            <button type="button" [class.activa]="pestana() === p.id" (click)="pestana.set(p.id)">
              {{ p.titulo }} <span class="contador num">{{ conteo()[p.id] }}</span>
            </button>
          }
        </nav>

        @if (pestana() === 'sobretiempo') {
          <div class="filtros" style="justify-content: space-between">
            <p class="muted" style="margin: 0; font-size: 13px">Valor hora = sueldo / 30 / 8. Las 2 primeras horas del día se pagan con
              <strong>25 %</strong> adicional y las siguientes con <strong>35 %</strong>. El sobretiempo es voluntario.</p>
            <div style="display: flex; gap: 8px">
              <input type="month" class="control" style="width: auto" [value]="mes()" (change)="cambiarMes($any($event.target).value)" />
              <button type="button" class="btn" (click)="exportarSobretiempo()" [disabled]="!sobretiempos().length">
                <app-icon name="bajada" [size]="16" /> Excel</button>
            </div>
          </div>
          @if (sobretiempos().length) {
            <div class="tabla-contenedor">
              <table class="tabla">
                <thead><tr><th>Trabajador</th><th>Día</th><th class="right">Horas</th><th class="right">Al 25 %</th><th class="right">Al 35 %</th>
                  <th class="right">Importe</th><th>Motivo</th><th class="right"></th></tr></thead>
                <tbody>
                  @for (s of sobretiempos(); track s.id) {
                    <tr>
                      <td>{{ s.trabajador }}<small class="muted" style="display: block">{{ s.area || '—' }}</small></td>
                      <td class="nowrap">{{ s.fecha | date: 'EEE d MMM y' }}</td>
                      <td class="right num">{{ s.horas }}</td>
                      <td class="right num">{{ s.horas25 }}</td>
                      <td class="right num">{{ s.horas35 }}</td>
                      <td class="right num"><strong>{{ soles(s.importe) }}</strong></td>
                      <td>{{ s.motivo || '—' }}<small class="muted" style="display: block">Registró {{ s.registradoPor }}</small></td>
                      <td class="right"><button type="button" class="btn btn-sm btn-fantasma" (click)="eliminarSobretiempo(s)">Eliminar</button></td>
                    </tr>
                  }
                </tbody>
                <tfoot><tr><td colspan="5"><strong>Total del mes</strong></td><td class="right num"><strong>{{ soles(totalSobretiempo()) }}</strong></td><td colspan="2"></td></tr></tfoot>
              </table>
            </div>
          } @else {
            <app-vacio icono="reloj" titulo="Sin sobretiempo este mes" texto="Registra las horas extra de los días que el trabajador marcó asistencia." />
          }
        }

        @if (pestana() === 'descuentos') {
          <p class="muted" style="margin: 0; padding: 12px 20px 0; font-size: 13px">
            Se descuentan del neto, después de pensión y renta. Las retenciones judiciales (juntas) no pasan del 60 % del neto; los adelantos,
            de lo que queda. El saldo de un adelanto baja cuando Contabilidad aprueba la planilla.</p>
          @if (descuentos().length) {
            <div class="tabla-contenedor">
              <table class="tabla">
                <thead><tr><th>Trabajador</th><th>Tipo</th><th class="right">Cuota / %</th><th class="right">Saldo</th><th>Vigencia</th><th>Referencia</th><th>Estado</th><th class="right"></th></tr></thead>
                <tbody>
                  @for (d of descuentos(); track d.id) {
                    <tr [style.opacity]="d.activo ? 1 : 0.6">
                      <td>{{ d.trabajador }}<small class="muted" style="display: block">{{ d.area || '—' }}</small></td>
                      <td>{{ d.tipoTexto }}</td>
                      <td class="right num">{{ d.porcentaje !== null ? d.porcentaje + ' %' : soles(d.cuota) }}</td>
                      <td class="right num">{{ d.saldo !== null ? soles(d.saldo) : '—' }}</td>
                      <td class="nowrap">{{ d.desde | date: 'MMM y' }} – {{ d.hasta ? (d.hasta | date: 'MMM y') : 'indefinido' }}</td>
                      <td>{{ d.referencia }}</td>
                      <td>
                        @if (d.activo) { <span class="badge badge-exito punto">Activo</span> }
                        @else { <span class="badge punto">Finalizado</span><small class="muted" style="display: block">{{ d.finalizadoPor }}</small> }
                      </td>
                      <td class="right">@if (d.activo) { <button type="button" class="btn btn-sm btn-fantasma" (click)="finalizar(d)">Finalizar</button> }</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <app-vacio icono="billetera" titulo="Sin descuentos programados" texto="Registra adelantos de sueldo o retenciones ordenadas por un juez." />
          }
        }

        @if (pestana() === 'reduccion') {
          <p class="muted" style="margin: 0; padding: 12px 20px 0; font-size: 13px">
            D. Leg. 1405: por acuerdo escrito, el trabajador puede reducir sus vacaciones de 30 a 15 días. Recibe sueldo / 30 por cada día reducido
            en la planilla del mes de pago. Los días reducidos salen de los 15 que se pueden fraccionar.</p>
          @if (acuerdos().length) {
            <div class="tabla-contenedor">
              <table class="tabla">
                <thead><tr><th>Trabajador</th><th>Periodo</th><th class="right">Días</th><th class="right">Compensación</th><th>Pago</th><th>Referencia</th><th class="right"></th></tr></thead>
                <tbody>
                  @for (a of acuerdos(); track a.id) {
                    <tr [style.opacity]="a.anulado ? 0.6 : 1">
                      <td>{{ a.trabajador }}<small class="muted" style="display: block">{{ a.area || '—' }}</small></td>
                      <td class="nowrap">{{ a.periodoDesde | date: 'd/MM/yy' }} – {{ a.periodoHasta | date: 'd/MM/yy' }}</td>
                      <td class="right num">{{ a.dias }}</td>
                      <td class="right num"><strong>{{ soles(a.compensacion) }}</strong></td>
                      <td class="nowrap">{{ a.fechaPago | date: 'd MMM y' }}</td>
                      <td>{{ a.referencia }} @if (a.anulado) { <span class="badge">anulado</span> }</td>
                      <td class="right">@if (!a.anulado) { <button type="button" class="btn btn-sm btn-fantasma" (click)="anularAcuerdo(a)">Anular</button> }</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <app-vacio icono="maleta" titulo="Sin acuerdos de reducción" texto="Registra aquí el acuerdo firmado con el trabajador." />
          }
        }
      </article>
    </div>

    <app-panel [abierto]="panel() === 'sobretiempo'" (cerrar)="panel.set(null)" etiqueta="Gestión laboral" titulo="Registrar sobretiempo"
      descripcion="Solo en días que el trabajador marcó asistencia. Se paga en la planilla de ese mes.">
      <form id="f-st" class="form-grid" [formGroup]="formSt" (ngSubmit)="guardarSobretiempo()" novalidate>
        <div class="campo completo">
          <label for="st-t">Trabajador</label>
          <select id="st-t" class="control" formControlName="trabajadorId">
            <option [ngValue]="0" disabled>Elige…</option>
            @for (t of trabajadores(); track t.id) { <option [ngValue]="t.id">{{ t.nombres }}</option> }
          </select>
        </div>
        <div class="campo"><label for="st-f">Día</label><input id="st-f" type="date" class="control" formControlName="fecha" [max]="hoy" /></div>
        <div class="campo"><label for="st-h">Horas extra</label><input id="st-h" type="number" class="control" min="0.5" max="8" step="0.5" formControlName="horas" /></div>
        <div class="campo completo">
          <label for="st-m">Motivo <span class="muted">(opcional)</span></label>
          <input id="st-m" class="control" maxlength="200" formControlName="motivo" placeholder="Cierre de inventario, pedido urgente…" />
        </div>
        @if (estimadoSobretiempo(); as e) { <p class="completo muted" style="margin: 0">Importe estimado: <strong>{{ soles(e) }}</strong></p> }
      </form>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="panel.set(null)">Cancelar</button>
        <button type="submit" form="f-st" class="btn btn-primario" [disabled]="guardando()">Registrar</button>
      </ng-container>
    </app-panel>

    <app-panel [abierto]="panel() === 'descuentos'" (cerrar)="panel.set(null)" etiqueta="Gestión laboral" titulo="Registrar descuento programado"
      descripcion="No se puede editar: si cambia, finalízalo y registra uno nuevo.">
      <form id="f-d" class="form-grid" [formGroup]="formD" (ngSubmit)="guardarDescuento()" novalidate>
        <div class="campo completo">
          <label for="d-t">Trabajador</label>
          <select id="d-t" class="control" formControlName="trabajadorId">
            <option [ngValue]="0" disabled>Elige…</option>
            @for (t of trabajadores(); track t.id) { <option [ngValue]="t.id">{{ t.nombres }}</option> }
          </select>
        </div>
        <div class="campo completo">
          <label for="d-tipo">Tipo</label>
          <select id="d-tipo" class="control" formControlName="tipo">
            @for (t of tiposDescuento; track t.valor) { <option [value]="t.valor">{{ t.texto }}</option> }
          </select>
          <small class="muted">{{ ayudaDescuento() }}</small>
        </div>
        @if (tipoD() === 'RETENCION_ALIMENTOS') {
          <div class="campo completo"><label for="d-p">Porcentaje del neto</label>
            <input id="d-p" type="number" class="control" min="1" max="60" step="0.5" formControlName="porcentaje" />
            <small class="muted">Máximo 60 %.</small></div>
        } @else {
          <div class="campo"><label for="d-c">Cuota mensual (S/)</label><input id="d-c" type="number" class="control" min="0.01" step="0.01" formControlName="cuota" /></div>
          @if (tipoD() === 'ADELANTO') {
            <div class="campo"><label for="d-s">Monto adelantado (S/)</label><input id="d-s" type="number" class="control" min="0.01" step="0.01" formControlName="saldo" />
              <small class="muted">Vacío = una sola cuota.</small></div>
          }
        }
        <div class="campo"><label for="d-desde">Desde (mes)</label><input id="d-desde" type="month" class="control" formControlName="desde" /></div>
        <div class="campo"><label for="d-hasta">Hasta (mes) <span class="muted">(opcional)</span></label><input id="d-hasta" type="month" class="control" formControlName="hasta" /></div>
        <div class="campo completo">
          <label for="d-ref">Referencia</label>
          <input id="d-ref" class="control" maxlength="150" formControlName="referencia" placeholder="Exp. 00123-2026-0-1801-JP-FC-01 / solicitud firmada" />
        </div>
      </form>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="panel.set(null)">Cancelar</button>
        <button type="submit" form="f-d" class="btn btn-primario" [disabled]="guardando()">Registrar</button>
      </ng-container>
    </app-panel>

    <app-panel [abierto]="panel() === 'reduccion'" (cerrar)="panel.set(null)" etiqueta="Gestión laboral" titulo="Acuerdo de reducción de vacaciones"
      descripcion="Requiere un acuerdo escrito firmado por el trabajador (D. Leg. 1405).">
      <form id="f-a" class="form-grid" [formGroup]="formA" (ngSubmit)="guardarAcuerdo()" novalidate>
        <div class="campo completo">
          <label for="a-t">Trabajador</label>
          <select id="a-t" class="control" formControlName="trabajadorId">
            <option [ngValue]="0" disabled>Elige…</option>
            @for (t of trabajadores(); track t.id) { <option [ngValue]="t.id">{{ t.nombres }}</option> }
          </select>
        </div>
        <div class="campo completo">
          <label for="a-p">Periodo vacacional</label>
          <select id="a-p" class="control" formControlName="periodoDesde">
            <option value="" disabled>{{ periodos().length ? 'Elige…' : 'Elige primero al trabajador' }}</option>
            @for (p of periodos(); track p.numero) {
              <option [value]="p.desde">Periodo {{ p.numero }} ({{ p.desde | date: 'd/MM/yy' }} – {{ p.hasta | date: 'd/MM/yy' }}) · saldo {{ p.saldo }} · reducidos {{ p.reducidos }}</option>
            }
          </select>
        </div>
        <div class="campo"><label for="a-d">Días a reducir</label><input id="a-d" type="number" class="control" min="1" max="15" formControlName="dias" /></div>
        <div class="campo"><label for="a-f">Fecha de pago</label><input id="a-f" type="date" class="control" formControlName="fechaPago" /></div>
        <div class="campo completo"><label for="a-r">Referencia del acuerdo</label>
          <input id="a-r" class="control" maxlength="150" formControlName="referencia" placeholder="Acuerdo N.° 001-2026 firmado el …" /></div>
        @if (estimadoAcuerdo(); as e) { <p class="completo muted" style="margin: 0">Compensación: <strong>{{ soles(e) }}</strong> (sueldo / 30 × días)</p> }
      </form>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="panel.set(null)">Cancelar</button>
        <button type="submit" form="f-a" class="btn btn-primario" [disabled]="guardando()">Registrar</button>
      </ng-container>
    </app-panel>
  `
})
export class GestionLaboral {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly soles = soles;
  protected readonly iniciales = iniciales;
  protected readonly colorAvatar = colorAvatar;
  protected readonly tiposDescuento = TIPOS_DESCUENTO;
  protected readonly hoy = hoyIso();

  protected readonly pestana = signal<Pestana>('sobretiempo');
  protected readonly pestanas: { id: Pestana; titulo: string }[] = [
    { id: 'sobretiempo', titulo: 'Sobretiempo' },
    { id: 'descuentos', titulo: 'Adelantos y retenciones' },
    { id: 'reduccion', titulo: 'Reducción de vacaciones' }
  ];
  protected readonly textoBoton = computed(() =>
    ({ sobretiempo: 'Registrar sobretiempo', descuentos: 'Registrar descuento', reduccion: 'Registrar acuerdo' })[this.pestana()]);

  protected readonly mes = signal(hoyIso().slice(0, 7));
  protected readonly trabajadores = signal<Trabajador[]>([]);
  protected readonly sobretiempos = signal<Sobretiempo[]>([]);
  protected readonly descuentos = signal<DescuentoProgramado[]>([]);
  protected readonly acuerdos = signal<AcuerdoVacacional[]>([]);
  protected readonly periodos = signal<PeriodoVacacional[]>([]);
  protected readonly panel = signal<Pestana | null>(null);
  protected readonly guardando = signal(false);

  protected readonly conteo = computed(() => ({
    sobretiempo: this.sobretiempos().length,
    descuentos: this.descuentos().filter((d) => d.activo).length,
    reduccion: this.acuerdos().filter((a) => !a.anulado).length
  }));
  protected readonly totalSobretiempo = computed(() => this.sobretiempos().reduce((s, x) => s + x.importe, 0));

  protected readonly formSt = this.fb.group({
    trabajadorId: [0, Validators.min(1)],
    fecha: [hoyIso(), Validators.required],
    horas: [2, [Validators.required, Validators.min(0.5), Validators.max(8)]],
    motivo: ['']
  });
  protected readonly formD = this.fb.group({
    trabajadorId: [0, Validators.min(1)],
    tipo: ['ADELANTO' as TipoDescuento],
    cuota: [null as number | null],
    porcentaje: [null as number | null],
    saldo: [null as number | null],
    desde: [hoyIso().slice(0, 7), Validators.required],
    hasta: [''],
    referencia: ['', [Validators.required, Validators.maxLength(150)]]
  });
  protected readonly formA = this.fb.group({
    trabajadorId: [0, Validators.min(1)],
    periodoDesde: ['', Validators.required],
    dias: [15, [Validators.required, Validators.min(1), Validators.max(15)]],
    fechaPago: [hoyIso(), Validators.required],
    referencia: ['', [Validators.required, Validators.maxLength(150)]]
  });

  protected readonly tipoD = signal<TipoDescuento>('ADELANTO');
  protected readonly ayudaDescuento = computed(() => TIPOS_DESCUENTO.find((t) => t.valor === this.tipoD())?.ayuda ?? '');
  private readonly valoresSt = signal(this.formSt.getRawValue());
  private readonly valoresA = signal(this.formA.getRawValue());

  /* Vista previa: el monto real lo calcula el backend */
  protected readonly estimadoSobretiempo = computed(() => {
    const v = this.valoresSt();
    const sueldo = this.trabajadores().find((t) => t.id === Number(v.trabajadorId))?.sueldo;
    if (!sueldo || !v.horas) return null;
    const hora = sueldo / 240;
    return Math.min(2, v.horas) * hora * 1.25 + Math.max(0, v.horas - 2) * hora * 1.35;
  });
  protected readonly estimadoAcuerdo = computed(() => {
    const v = this.valoresA();
    const sueldo = this.trabajadores().find((t) => t.id === Number(v.trabajadorId))?.sueldo;
    return sueldo && v.dias ? (sueldo / 30) * v.dias : null;
  });

  constructor() {
    this.formD.controls.tipo.valueChanges.subscribe((t) => this.tipoD.set(t));
    this.formSt.valueChanges.subscribe(() => this.valoresSt.set(this.formSt.getRawValue()));
    this.formA.valueChanges.subscribe(() => this.valoresA.set(this.formA.getRawValue()));
    this.formA.controls.trabajadorId.valueChanges.subscribe((id) => {
      this.periodos.set([]);
      this.formA.controls.periodoDesde.setValue('');
      if (!id) return;
      this.api.ausencias.vacacionesDe(Number(id)).subscribe({
        next: (r) => this.periodos.set(r.periodos.filter((p) => ['DISPONIBLE', 'POR_VENCER', 'EN_CURSO'].includes(p.estado) && p.saldo > 0)),
        error: (e) => this.toast.error(mensajeDeError(e))
      });
    });
    forkJoin({ trabajadores: this.api.personal.listar(), descuentos: this.api.nomina.descuentos(), acuerdos: this.api.nomina.acuerdos() })
      .subscribe({
        next: ({ trabajadores, descuentos, acuerdos }) => {
          this.trabajadores.set(trabajadores.filter((t) => t.estado === 'ACTIVO' && t.sueldo).sort((a, b) => a.nombres.localeCompare(b.nombres, 'es')));
          this.descuentos.set(descuentos);
          this.acuerdos.set(acuerdos);
        },
        error: (e) => this.toast.error(mensajeDeError(e))
      });
    this.cargarSobretiempo();
  }

  protected cambiarMes(valor: string): void {
    if (!valor) return;
    this.mes.set(valor);
    this.cargarSobretiempo();
  }

  private cargarSobretiempo(): void {
    const [anio, mes] = this.mes().split('-').map(Number);
    this.api.nomina.sobretiempos(anio, mes).subscribe({
      next: (lista) => this.sobretiempos.set(lista),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected abrir(): void {
    const p = this.pestana();
    if (p === 'sobretiempo') this.formSt.reset({ trabajadorId: 0, fecha: hoyIso(), horas: 2, motivo: '' });
    if (p === 'descuentos') this.formD.reset({ trabajadorId: 0, tipo: 'ADELANTO', cuota: null, porcentaje: null, saldo: null,
      desde: hoyIso().slice(0, 7), hasta: '', referencia: '' });
    if (p === 'reduccion') this.formA.reset({ trabajadorId: 0, periodoDesde: '', dias: 15, fechaPago: hoyIso(), referencia: '' });
    this.panel.set(p);
  }

  private terminar(ok: boolean, mensaje?: string): void {
    this.guardando.set(false);
    if (ok) {
      this.panel.set(null);
      if (mensaje) this.toast.exito(mensaje);
    }
  }

  protected guardarSobretiempo(): void {
    const v = this.formSt.getRawValue();
    if (this.formSt.invalid) {
      this.formSt.markAllAsTouched();
      this.toast.error('Completa trabajador, día y horas (de 0.5 a 8).');
      return;
    }
    this.guardando.set(true);
    this.api.nomina.registrarSobretiempo({ trabajadorId: Number(v.trabajadorId), fecha: v.fecha, horas: Number(v.horas), motivo: v.motivo.trim() || null })
      .subscribe({
        next: (s) => {
          if (s.fecha.slice(0, 7) === this.mes()) this.sobretiempos.update((l) => [s, ...l]);
          this.terminar(true, `${s.horas} h de sobretiempo registradas para ${s.trabajador}.`);
        },
        error: (e) => {
          this.toast.error(mensajeDeError(e));
          this.terminar(false);
        }
      });
  }

  protected async eliminarSobretiempo(s: Sobretiempo): Promise<void> {
    const ok = await this.confirm.preguntar({ titulo: 'Eliminar sobretiempo', mensaje: `${s.horas} h de ${s.trabajador} el ${s.fecha}.`,
      accion: 'Eliminar', peligro: true });
    if (!ok) return;
    this.api.nomina.eliminarSobretiempo(s.id).subscribe({
      next: () => this.sobretiempos.update((l) => l.filter((x) => x.id !== s.id)),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected async guardarDescuento(): Promise<void> {
    const v = this.formD.getRawValue();
    const alimentos = v.tipo === 'RETENCION_ALIMENTOS';
    if (this.formD.invalid || (alimentos ? !v.porcentaje : !v.cuota)) {
      this.formD.markAllAsTouched();
      this.toast.error(alimentos ? 'Indica el porcentaje (hasta 60 %).' : 'Completa trabajador, cuota y referencia.');
      return;
    }
    if (alimentos && Number(v.porcentaje) > 60) {
      this.toast.error('La retención por alimentos no puede pasar del 60 %.');
      return;
    }
    const ok = await this.confirm.preguntar({ titulo: 'Registrar descuento',
      mensaje: 'Se aplicará en cada planilla desde el mes indicado. No se puede editar después.', accion: 'Registrar' });
    if (!ok) return;
    this.guardando.set(true);
    this.api.nomina.registrarDescuento({
      trabajadorId: Number(v.trabajadorId), tipo: v.tipo,
      cuota: alimentos ? null : Number(v.cuota), porcentaje: alimentos ? Number(v.porcentaje) : null,
      saldo: v.tipo === 'ADELANTO' ? Number(v.saldo || v.cuota) : null,
      desde: `${v.desde}-01`, hasta: v.hasta ? `${v.hasta}-01` : null, referencia: v.referencia.trim()
    }).subscribe({
      next: (d) => {
        this.descuentos.update((l) => [d, ...l]);
        this.terminar(true, `${d.tipoTexto} registrado para ${d.trabajador}.`);
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.terminar(false);
      }
    });
  }

  protected async finalizar(d: DescuentoProgramado): Promise<void> {
    const ok = await this.confirm.preguntar({ titulo: 'Finalizar descuento',
      mensaje: `${d.tipoTexto} de ${d.trabajador} dejará de aplicarse desde la próxima planilla.`, accion: 'Finalizar', peligro: true });
    if (!ok) return;
    this.api.nomina.finalizarDescuento(d.id).subscribe({
      next: (r) => this.descuentos.update((l) => l.map((x) => (x.id === r.id ? r : x))),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected guardarAcuerdo(): void {
    const v = this.formA.getRawValue();
    if (this.formA.invalid) {
      this.formA.markAllAsTouched();
      this.toast.error('Completa trabajador, periodo, días (1 a 15), fecha de pago y referencia.');
      return;
    }
    this.guardando.set(true);
    this.api.nomina.registrarAcuerdo({ trabajadorId: Number(v.trabajadorId), periodoDesde: v.periodoDesde, dias: Number(v.dias),
      fechaPago: v.fechaPago, referencia: v.referencia.trim() }).subscribe({
      next: (a) => {
        this.acuerdos.update((l) => [a, ...l]);
        this.terminar(true, `Acuerdo registrado: ${a.dias} días, ${soles(a.compensacion)} en la planilla de pago.`);
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.terminar(false);
      }
    });
  }

  protected async anularAcuerdo(a: AcuerdoVacacional): Promise<void> {
    const ok = await this.confirm.preguntar({ titulo: 'Anular acuerdo',
      mensaje: `${a.trabajador} recupera ${a.dias} días de vacaciones y no se paga la compensación.`, accion: 'Anular', peligro: true });
    if (!ok) return;
    this.api.nomina.anularAcuerdo(a.id).subscribe({
      next: (r) => this.acuerdos.update((l) => l.map((x) => (x.id === r.id ? r : x))),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected exportarSobretiempo(): void {
    descargarCsv(`sobretiempo-${this.mes()}.csv`, [
      ['Trabajador', 'Área', 'Día', 'Horas', 'Horas al 25 %', 'Horas al 35 %', 'Importe', 'Motivo'],
      ...this.sobretiempos().map((s) => [s.trabajador, s.area, s.fecha, s.horas, s.horas25, s.horas35, s.importe, s.motivo])
    ]);
  }
}
