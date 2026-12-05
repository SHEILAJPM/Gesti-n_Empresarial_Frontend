import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { CandidatoConciliacion, LineaExtracto, MovimientoBancario, ResumenConciliacion } from '../../core/models';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { descargarCsv } from '../../shared/csv';
import { hoyIso, soles } from '../../shared/formato';
import { Icon } from '../../shared/icon';
import { Panel } from '../../shared/panel';
import { StatCard } from '../../shared/stat-card';

/* Conciliación bancaria: se importa el extracto del banco y cada línea se empareja con un pago o un cobro del sistema */
@Component({
  selector: 'app-conciliacion',
  imports: [DatePipe, PageHeader, Icon, Panel, Vacio, StatCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pila">
      <app-page-header seccion="Finanzas" titulo="Conciliación bancaria"
        descripcion="Importa el extracto del banco (CSV: fecha; descripción; referencia; monto con signo) y empareja cada línea con un pago o un cobro.">
        <label class="btn"><app-icon name="subida" [size]="16" /> Importar extracto
          <input type="file" accept=".csv,.txt" hidden (change)="importar($event)" /></label>
        <button type="button" class="btn" (click)="plantilla()"><app-icon name="bajada" [size]="16" /> Plantilla</button>
        <button type="button" class="btn btn-primario" (click)="automatico()"><app-icon name="check" [size]="16" /> Conciliar automáticamente</button>
      </app-page-header>

      <div style="display: flex; gap: 8px; align-items: center">
        <label class="muted" for="cb-d">Desde</label><input id="cb-d" type="date" class="control" style="width: auto" [value]="desde()" (change)="desde.set($any($event.target).value); cargar()" />
        <label class="muted" for="cb-h">hasta</label><input id="cb-h" type="date" class="control" style="width: auto" [value]="hasta()" (change)="hasta.set($any($event.target).value); cargar()" />
      </div>

      @if (resumen(); as r) {
        <section class="grid-kpi">
          <app-stat-card titulo="Abonos" [valor]="r.abonos" formato="soles" icono="bajada" tono="exito" />
          <app-stat-card titulo="Cargos" [valor]="r.cargos" formato="soles" icono="subida" tono="peligro" />
          <app-stat-card titulo="Conciliadas" [valor]="r.conciliados" icono="checkCirculo" tono="info" />
          <app-stat-card titulo="Por conciliar" [valor]="r.pendientes" icono="alerta" tono="alerta" />
        </section>
      }

      <article class="card entrada">
        @if (movimientos().length) {
          <div class="tabla-contenedor">
            <table class="tabla">
              <thead><tr><th>Fecha</th><th>Descripción del banco</th><th class="right">Monto</th><th>Conciliado con</th><th class="right"></th></tr></thead>
              <tbody>
                @for (m of movimientos(); track m.id) {
                  <tr>
                    <td class="nowrap">{{ m.fecha | date: 'd MMM y' }}</td>
                    <td>{{ m.descripcion }}<small class="muted" style="display: block">{{ m.referencia || '' }}</small></td>
                    <td class="right num" [style.color]="m.monto < 0 ? 'var(--danger)' : 'var(--success)'"><strong>{{ soles(m.monto) }}</strong></td>
                    <td>
                      @if (m.conciliadoTipo) { <span class="badge badge-exito punto">{{ m.conciliadoCon || m.conciliadoTipo }}</span>
                        <small class="muted" style="display: block">{{ m.conciliadoPor }}{{ m.nota ? ' · ' + m.nota : '' }}</small> }
                      @else { <span class="badge badge-alerta punto">Pendiente · {{ m.candidatos }} posibles</span> }
                    </td>
                    <td class="right">
                      <div class="acciones" style="opacity: 1">
                        @if (m.conciliadoTipo) { <button type="button" class="btn btn-sm btn-fantasma" (click)="deshacer(m)">Deshacer</button> }
                        @else {
                          <button type="button" class="btn btn-sm btn-primario" (click)="abrir(m)">Conciliar</button>
                          <button type="button" class="btn btn-sm btn-fantasma" (click)="eliminar(m)" aria-label="Eliminar"><app-icon name="eliminar" [size]="14" /></button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <app-vacio icono="banco" titulo="Sin movimientos en el rango" texto="Importa el extracto del banco en CSV." /> }
      </article>

      @if (resumen()?.sistemaSinBanco?.length) {
        <article class="card entrada">
          <header class="card-cabecera"><div><h3>En el sistema, pero no en el banco</h3><p>Pagos y cobros del rango que aún no aparecen en el extracto.</p></div></header>
          <div class="tabla-contenedor"><table class="tabla"><tbody>
            @for (c of resumen()!.sistemaSinBanco; track c.tipo + c.id) {
              <tr><td class="nowrap">{{ c.fecha | date: 'd MMM y' }}</td><td>{{ c.tipo === 'PAGO' ? 'Pago' : 'Cobro' }} · {{ c.descripcion }}</td><td class="right num">{{ soles(c.monto) }}</td></tr>
            }
          </tbody></table></div>
        </article>
      }
    </div>

    <app-panel [abierto]="!!actual()" (cerrar)="actual.set(null)" etiqueta="Conciliación" titulo="Conciliar línea"
      [descripcion]="actual() ? actual()!.descripcion + ' · ' + soles(actual()!.monto) : ''">
      <div class="pila">
        @for (c of candidatos(); track c.tipo + c.id) {
          <button type="button" class="btn" style="justify-content: space-between; width: 100%" (click)="conciliar(c)">
            <span>{{ c.tipo === 'PAGO' ? 'Pago' : 'Cobro' }} · {{ c.descripcion }} · {{ c.fecha | date: 'd MMM' }}
              @if (c.coincideReferencia) { <span class="badge badge-exito">misma referencia</span> }</span>
            <span class="num">{{ soles(c.monto) }} · {{ c.diasDiferencia }} d</span>
          </button>
        } @empty { <p class="muted">No hay pagos ni cobros con ese monto cerca de esa fecha.</p> }
        <div class="campo"><label for="cb-n">O concilia manualmente (comisión, ITF, interés…)</label>
          <input id="cb-n" class="control" maxlength="200" placeholder="Nota" [value]="nota()" (input)="nota.set($any($event.target).value)" /></div>
        <button type="button" class="btn" [disabled]="!nota().trim()" (click)="manual()">Conciliar manualmente</button>
      </div>
    </app-panel>
  `
})
export class Conciliacion {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly soles = soles;
  protected readonly desde = signal(hoyIso().slice(0, 8) + '01');
  protected readonly hasta = signal(hoyIso());
  protected readonly movimientos = signal<MovimientoBancario[]>([]);
  protected readonly resumen = signal<ResumenConciliacion | null>(null);
  protected readonly actual = signal<MovimientoBancario | null>(null);
  protected readonly candidatos = signal<CandidatoConciliacion[]>([]);
  protected readonly nota = signal('');

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.api.conciliacion.listar(this.desde(), this.hasta()).subscribe({ next: (l) => this.movimientos.set(l), error: (e) => this.toast.error(mensajeDeError(e)) });
    this.api.conciliacion.resumen(this.desde(), this.hasta()).subscribe({ next: (r) => this.resumen.set(r), error: () => undefined });
  }

  /* Acepta ";" o "," y fechas dd/mm/aaaa o aaaa-mm-dd */
  protected async importar(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;
    const filas = (await archivo.text()).replace(/^\uFEFF/, '').split(/\r?\n/).filter((f) => f.trim());
    const lineas: LineaExtracto[] = [];
    for (const fila of filas) {
      const c = fila.split(fila.includes(';') ? ';' : ',').map((x) => x.trim().replace(/^"|"$/g, ''));
      if (c.length < 4) continue;
      const fecha = /^\d{2}\/\d{2}\/\d{4}$/.test(c[0]) ? c[0].split('/').reverse().join('-') : c[0];
      const monto = Number(c[3].replace(/\s/g, '').replace(/,(\d{2})$/, '.$1').replace(/,/g, ''));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(monto)) continue;
      lineas.push({ fecha, descripcion: c[1] || 'Sin descripción', referencia: c[2] || null, monto });
    }
    if (!lineas.length) {
      this.toast.error('No se encontró ninguna línea válida: fecha; descripción; referencia; monto.');
      return;
    }
    this.api.conciliacion.importar(lineas).subscribe({
      next: (r) => {
        this.toast.exito(`${r.importados} líneas importadas (${r.duplicados} repetidas, ${r.conciliadosAutomaticamente} conciliadas solas).`);
        this.cargar();
      },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected plantilla(): void {
    descargarCsv('extracto-plantilla.csv', [['Fecha', 'Descripción', 'Referencia', 'Monto'],
      [hoyIso().split('-').reverse().join('/'), 'ABONO TRANSFERENCIA CLIENTE', 'OP123456', '1180.00'],
      [hoyIso().split('-').reverse().join('/'), 'PAGO PROVEEDOR', 'OP654321', '-590.00']]);
  }

  protected automatico(): void {
    this.api.conciliacion.automatico().subscribe({
      next: (n) => { this.toast.exito(`${n} líneas conciliadas automáticamente.`); this.cargar(); },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected abrir(m: MovimientoBancario): void {
    this.actual.set(m);
    this.nota.set('');
    this.candidatos.set([]);
    this.api.conciliacion.candidatos(m.id).subscribe({ next: (l) => this.candidatos.set(l), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected conciliar(c: CandidatoConciliacion): void {
    this.enviar(c.tipo, c.id, null);
  }

  protected manual(): void {
    this.enviar('MANUAL', null, this.nota().trim());
  }

  private enviar(tipo: CandidatoConciliacion['tipo'], id: number | null, nota: string | null): void {
    const m = this.actual();
    if (!m) return;
    this.api.conciliacion.conciliar(m.id, tipo, id, nota).subscribe({
      next: () => { this.actual.set(null); this.toast.exito('Línea conciliada.'); this.cargar(); },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected deshacer(m: MovimientoBancario): void {
    this.api.conciliacion.deshacer(m.id).subscribe({ next: () => this.cargar(), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected async eliminar(m: MovimientoBancario): Promise<void> {
    const ok = await this.confirm.preguntar({ titulo: 'Eliminar línea', mensaje: `${m.descripcion} · ${soles(m.monto)}`, accion: 'Eliminar', peligro: true });
    if (!ok) return;
    this.api.conciliacion.eliminar(m.id).subscribe({ next: () => this.cargar(), error: (e) => this.toast.error(mensajeDeError(e)) });
  }
}
