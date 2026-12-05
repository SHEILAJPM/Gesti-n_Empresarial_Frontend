import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { AuthService } from '../../core/auth/auth.service';
import { Liquidacion, ResultadoBeneficio, Trabajador } from '../../core/models';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { descargarCsv } from '../../shared/csv';
import { hoyIso, soles } from '../../shared/formato';
import { Icon } from '../../shared/icon';

type Pestana = 'gratificacion' | 'cts' | 'liquidacion';

/* Gratificaciones (Ley 27735), CTS (D. Leg. 650) y liquidación de beneficios sociales al cese */
@Component({
  selector: 'app-beneficios',
  imports: [DatePipe, PageHeader, Icon, Vacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.barra { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; padding: 14px 20px; }
    .barra .grupo { display: flex; gap: 8px; align-items: center; }
    .nota { margin: 0; padding: 0 20px 12px; font-size: 13px; }`,
  template: `
    <div class="pila">
      <app-page-header seccion="Recursos humanos" titulo="Gratificación, CTS y liquidación"
        descripcion="Cálculo según la ley peruana con los sueldos de las fichas. Contabilidad registra el pago y se crea en Pagos." />

      <article class="card entrada">
        <nav class="pestanas" aria-label="Beneficio">
          @for (p of pestanas; track p.id) {
            <button type="button" [class.activa]="pestana() === p.id" (click)="cambiar(p.id)">{{ p.titulo }}</button>
          }
        </nav>

        @if (pestana() !== 'liquidacion') {
          <div class="barra">
            <div class="grupo">
              <select class="control" style="width: auto" [value]="anio()" (change)="anio.set(+$any($event.target).value); cargar()">
                @for (a of anios; track a) { <option [value]="a" [selected]="a === anio()">{{ a }}</option> }
              </select>
              <select class="control" style="width: auto" [value]="mes()" (change)="mes.set(+$any($event.target).value); cargar()">
                @if (pestana() === 'gratificacion') { <option value="7" [selected]="mes() === 7">Julio</option><option value="12" [selected]="mes() === 12">Diciembre</option> }
                @else { <option value="5" [selected]="mes() === 5">Mayo</option><option value="11" [selected]="mes() === 11">Noviembre</option> }
              </select>
            </div>
            <div class="grupo">
              <button type="button" class="btn" [disabled]="!resultado()?.lineas?.length" (click)="exportar()"><app-icon name="bajada" [size]="16" /> Excel</button>
              @if (puedePagar) {
                <input type="date" class="control" style="width: auto" [value]="fechaPago()" (change)="fechaPago.set($any($event.target).value)" />
                <button type="button" class="btn btn-primario" [disabled]="!pendientes()" (click)="pagar()">
                  <app-icon name="billetera" [size]="16" /> Registrar pago ({{ pendientes() }})</button>
              }
            </div>
          </div>
          @if (resultado(); as r) {
            <p class="nota muted">
              @if (pestana() === 'gratificacion') {
                Semestre {{ r.desde | date: 'MMM y' }} – {{ r.hasta | date: 'MMM y' }}: sueldo / 6 por cada mes calendario completo.
                No paga pensión; se suma la bonificación extraordinaria del 9 % (Ley 30334). Plazo: {{ r.fechaLimite | date: 'd MMM y' }}.
              } @else {
                Periodo {{ r.desde | date: 'd MMM y' }} – {{ r.hasta | date: 'd MMM y' }}: (sueldo + 1/6 de la gratificación) / 12 por mes
                y / 360 por día. Se deposita en la cuenta CTS hasta el {{ r.fechaLimite | date: 'd MMM y' }}.
              }
            </p>
            @if (r.lineas.length) {
              <div class="tabla-contenedor">
                <table class="tabla">
                  <thead><tr><th>Trabajador</th><th class="right">Sueldo</th><th class="right">Tiempo</th>
                    @if (pestana() === 'cts') { <th class="right">Rem. computable</th> }
                    <th class="right">{{ pestana() === 'cts' ? 'CTS' : 'Gratificación' }}</th>
                    @if (pestana() === 'gratificacion') { <th class="right">Bonif. 9 %</th> }
                    <th class="right">Total</th><th>Estado</th></tr></thead>
                  <tbody>
                    @for (l of r.lineas; track l.trabajadorId) {
                      <tr>
                        <td>{{ l.nombres }}<small class="muted" style="display: block">{{ l.area || '—' }}</small></td>
                        <td class="right num">{{ soles(l.sueldo) }}</td>
                        <td class="right num">{{ l.meses }} m{{ l.dias ? ' ' + l.dias + ' d' : '' }}</td>
                        @if (pestana() === 'cts') { <td class="right num">{{ soles(l.remuneracionComputable) }}</td> }
                        <td class="right num">{{ soles(l.monto) }}</td>
                        @if (pestana() === 'gratificacion') { <td class="right num">{{ soles(l.bonificacion) }}</td> }
                        <td class="right num"><strong>{{ soles(l.total) }}</strong></td>
                        <td>@if (l.pagado) { <span class="badge badge-exito punto">Pago registrado</span> } @else { <span class="badge badge-alerta punto">Pendiente</span> }</td>
                      </tr>
                    }
                  </tbody>
                  <tfoot><tr><td colspan="5"><strong>Total</strong></td>
                    <td class="right num"><strong>{{ soles(r.total) }}</strong></td><td></td></tr></tfoot>
                </table>
              </div>
            } @else {
              <app-vacio icono="calculadora" titulo="Nadie con derecho en ese periodo" texto="Se necesita al menos un mes completo de servicios." />
            }
          }
        } @else {
          <div class="barra">
            <div class="grupo">
              <select class="control" style="width: auto; min-width: 240px" [value]="trabajadorId() ?? ''" (change)="elegir(+$any($event.target).value)">
                <option value="" disabled>Elige al trabajador…</option>
                @for (t of trabajadores(); track t.id) { <option [value]="t.id" [selected]="t.id === trabajadorId()">{{ t.nombres }}{{ t.estado === 'CESADO' ? ' (cesado)' : '' }}</option> }
              </select>
              @if (liquidacion() && !liquidacion()!.cesado) {
                <label class="muted" for="lq-f" style="font-size: 13px">Simular cese al</label>
                <input id="lq-f" type="date" class="control" style="width: auto" [value]="fechaSimulada()" (change)="simular($any($event.target).value)" />
              }
            </div>
            @if (liquidacion(); as l) {
              <div class="grupo">
                <button type="button" class="btn" (click)="imprimir()"><app-icon name="documento" [size]="16" /> PDF</button>
                @if (puedePagar && l.cesado && !l.pagado) {
                  <button type="button" class="btn btn-primario" (click)="pagarLiquidacion(l)"><app-icon name="billetera" [size]="16" /> Registrar pago</button>
                }
              </div>
            }
          </div>
          @if (liquidacion(); as l) {
            <div class="card-cuerpo" id="liquidacion-imprimible">
              <h3 style="margin: 0 0 4px">Liquidación de beneficios sociales</h3>
              <p class="muted" style="margin: 0 0 12px">{{ l.nombres }} · DNI {{ l.documentoIdentidad }} · {{ l.area || '—' }} ·
                Ingreso {{ l.fechaIngreso | date: 'd/MM/y' }} · Cese {{ l.fechaCese | date: 'd/MM/y' }}{{ l.motivoCese ? ' (' + l.motivoCese + ')' : '' }} ·
                Sueldo {{ soles(l.sueldo) }}</p>
              @if (!l.cesado) { <p class="badge badge-info">Simulación: el trabajador sigue activo</p> }
              <table class="tabla">
                <thead><tr><th>Concepto</th><th>Cálculo</th><th class="right">Monto</th></tr></thead>
                <tbody>
                  @for (c of l.conceptos; track c.concepto) {
                    <tr><td>{{ c.concepto }}</td><td class="muted">{{ c.calculo }}</td><td class="right num">{{ soles(c.monto) }}</td></tr>
                  } @empty { <tr><td colspan="3" class="muted">Sin beneficios pendientes.</td></tr> }
                </tbody>
                <tfoot><tr><td colspan="2"><strong>Total a pagar</strong></td><td class="right num"><strong>{{ soles(l.total) }}</strong></td></tr></tfoot>
              </table>
              <p class="muted" style="font-size: 13px; margin: 12px 0 0">
                Se paga dentro de las 48 horas del cese (hasta el {{ l.fechaLimite | date: 'd MMM y' }}).
                La remuneración de los días trabajados del último mes va en su planilla.
                @if (l.pagado) { <strong>Pago ya registrado.</strong> }
              </p>
            </div>
          } @else {
            <app-vacio icono="usuario" titulo="Elige a un trabajador" texto="Los cesados muestran su liquidación; a los activos se les puede simular." />
          }
        }
      </article>
    </div>
  `
})
export class Beneficios {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly puedePagar = inject(AuthService).puede('beneficios.pagar');
  protected readonly soles = soles;

  protected readonly pestanas: { id: Pestana; titulo: string }[] = [
    { id: 'gratificacion', titulo: 'Gratificación' },
    { id: 'cts', titulo: 'CTS' },
    { id: 'liquidacion', titulo: 'Liquidación al cese' }
  ];
  protected readonly pestana = signal<Pestana>('gratificacion');
  private readonly hoy = new Date();
  protected readonly anios = [this.hoy.getFullYear() + 1, this.hoy.getFullYear(), this.hoy.getFullYear() - 1, this.hoy.getFullYear() - 2];
  protected readonly anio = signal(this.hoy.getFullYear());
  protected readonly mes = signal(this.hoy.getMonth() + 1 >= 7 ? 12 : 7);
  protected readonly fechaPago = signal(hoyIso());
  protected readonly resultado = signal<ResultadoBeneficio | null>(null);
  protected readonly pendientes = computed(() => this.resultado()?.lineas.filter((l) => !l.pagado && l.total > 0).length ?? 0);

  protected readonly trabajadores = signal<Trabajador[]>([]);
  protected readonly trabajadorId = signal<number | null>(null);
  protected readonly liquidacion = signal<Liquidacion | null>(null);
  protected readonly fechaSimulada = signal(hoyIso());

  constructor() {
    this.cargar();
    this.api.personal.listar().subscribe({
      next: (lista) => this.trabajadores.set(lista.filter((t) => t.sueldo && t.fechaIngreso)
        .sort((a, b) => (a.estado === b.estado ? a.nombres.localeCompare(b.nombres, 'es') : a.estado === 'CESADO' ? -1 : 1))),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected cambiar(p: Pestana): void {
    this.pestana.set(p);
    const m = this.hoy.getMonth() + 1;
    if (p === 'gratificacion') this.mes.set(m >= 7 ? 12 : 7);
    if (p === 'cts') this.mes.set(m >= 5 && m < 11 ? 5 : 11);
    if (p !== 'liquidacion') this.cargar();
  }

  protected cargar(): void {
    this.resultado.set(null);
    const llamada = this.pestana() === 'cts' ? this.api.beneficios.cts(this.anio(), this.mes()) : this.api.beneficios.gratificacion(this.anio(), this.mes());
    llamada.subscribe({ next: (r) => this.resultado.set(r), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected async pagar(): Promise<void> {
    const r = this.resultado();
    if (!r) return;
    const nombre = this.pestana() === 'cts' ? 'el depósito de CTS' : 'la gratificación';
    const ok = await this.confirm.preguntar({ titulo: 'Registrar pago',
      mensaje: `Se crearán ${this.pendientes()} pagos pendientes por ${nombre} en el módulo de Pagos.`, accion: 'Registrar' });
    if (!ok) return;
    const llamada = this.pestana() === 'cts'
      ? this.api.beneficios.pagarCts(r.anio, r.mes, this.fechaPago())
      : this.api.beneficios.pagarGratificacion(r.anio, r.mes, this.fechaPago());
    llamada.subscribe({
      next: (nuevo) => {
        this.resultado.set(nuevo);
        this.toast.exito('Pagos registrados. Contabilidad los marca como pagados en Pagos.');
      },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected elegir(id: number): void {
    this.trabajadorId.set(id);
    this.fechaSimulada.set(hoyIso());
    this.cargarLiquidacion();
  }

  protected simular(fecha: string): void {
    if (!fecha) return;
    this.fechaSimulada.set(fecha);
    this.cargarLiquidacion(fecha);
  }

  private cargarLiquidacion(fecha?: string): void {
    const id = this.trabajadorId();
    if (!id) return;
    this.api.beneficios.liquidacion(id, fecha).subscribe({
      next: (l) => this.liquidacion.set(l),
      error: (e) => {
        this.liquidacion.set(null);
        this.toast.error(mensajeDeError(e));
      }
    });
  }

  protected async pagarLiquidacion(l: Liquidacion): Promise<void> {
    const ok = await this.confirm.preguntar({ titulo: 'Registrar pago de liquidación',
      mensaje: `${soles(l.total)} para ${l.nombres}. Se crea un pago pendiente en Pagos.`, accion: 'Registrar' });
    if (!ok) return;
    this.api.beneficios.pagarLiquidacion(l.trabajadorId, hoyIso()).subscribe({
      next: (r) => {
        this.liquidacion.set(r);
        this.toast.exito('Liquidación registrada en Pagos.');
      },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected exportar(): void {
    const r = this.resultado();
    if (!r) return;
    const cts = r.tipo === 'CTS';
    descargarCsv(`${cts ? 'cts' : 'gratificacion'}-${r.anio}-${String(r.mes).padStart(2, '0')}.csv`, [
      ['Trabajador', 'DNI', 'Área', 'Sueldo', 'Meses', 'Días', 'Remuneración computable', cts ? 'CTS' : 'Gratificación', 'Bonificación 9 %', 'Total', 'Estado'],
      ...r.lineas.map((l) => [l.nombres, l.documentoIdentidad, l.area, l.sueldo, l.meses, l.dias, l.remuneracionComputable, l.monto,
        l.bonificacion, l.total, l.pagado ? 'Pago registrado' : 'Pendiente'])
    ]);
  }

  /* Imprime solo la liquidación; el navegador permite guardarla como PDF */
  protected imprimir(): void {
    const contenido = document.getElementById('liquidacion-imprimible')?.innerHTML;
    const ventana = window.open('', '_blank', 'width=900,height=700');
    if (!contenido || !ventana) return;
    ventana.document.write(`<html><head><title>Liquidación</title><style>
      body { font-family: system-ui, sans-serif; padding: 24px; color: #111 } table { width: 100%; border-collapse: collapse; margin-top: 12px }
      th, td { border-bottom: 1px solid #ccc; padding: 6px 8px; text-align: left; font-size: 13px } .right { text-align: right }
      .muted { color: #555 } .badge { font-size: 12px }</style></head><body>${contenido}</body></html>`);
    ventana.document.close();
    ventana.focus();
    ventana.print();
  }
}
