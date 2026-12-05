import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { AuthService } from '../../core/auth/auth.service';
import { Almacen, Cliente, Cotizacion, EstadoCotizacion, LineaDocumento, Producto } from '../../core/models';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { descargarCsv } from '../../shared/csv';
import { hoyIso, soles } from '../../shared/formato';
import { Icon } from '../../shared/icon';
import { LineasDocumento } from '../../shared/lineas-documento';
import { Panel } from '../../shared/panel';

const ESTADOS: Record<EstadoCotizacion, { texto: string; clase: string }> = {
  BORRADOR: { texto: 'Borrador', clase: '' },
  ENVIADA: { texto: 'Enviada', clase: 'badge-info' },
  ACEPTADA: { texto: 'Aceptada', clase: 'badge-exito' },
  RECHAZADA: { texto: 'Rechazada', clase: 'badge-peligro' },
  CONVERTIDA: { texto: 'Convertida en venta', clase: 'badge-exito' }
};

/* Cotización → el cliente la acepta → se convierte en boleta o factura con los mismos precios */
@Component({
  selector: 'app-cotizaciones',
  imports: [DatePipe, PageHeader, Icon, Panel, Vacio, LineasDocumento],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pila">
      <app-page-header seccion="Comercial" titulo="Cotizaciones" descripcion="Propuestas de precio para el cliente. Al aceptarla, se convierte en venta con un clic.">
        <button type="button" class="btn" [disabled]="!cotizaciones().length" (click)="exportar()"><app-icon name="bajada" [size]="16" /> Excel</button>
        @if (puedeEditar) { <button type="button" class="btn btn-primario" (click)="abrir(null)"><app-icon name="mas" [size]="17" /> Nueva cotización</button> }
      </app-page-header>
      <article class="card entrada">
        @if (cotizaciones().length) {
          <div class="tabla-contenedor">
            <table class="tabla">
              <thead><tr><th>Número</th><th>Cliente</th><th>Fecha</th><th>Válida hasta</th><th class="right">Total</th><th>Estado</th><th class="right"></th></tr></thead>
              <tbody>
                @for (c of cotizaciones(); track c.id) {
                  <tr (click)="abierta.set(abierta() === c.id ? null : c.id)" style="cursor: pointer">
                    <td class="num"><strong>{{ c.numero }}</strong></td>
                    <td>{{ c.cliente }}<small class="muted" style="display: block">{{ c.documentoCliente }}</small></td>
                    <td class="nowrap">{{ c.fecha | date: 'd MMM y' }}</td>
                    <td class="nowrap">{{ c.validaHasta | date: 'd MMM y' }} @if (c.vencida && c.estado !== 'CONVERTIDA') { <span class="badge badge-alerta">vencida</span> }</td>
                    <td class="right num"><strong>{{ soles(c.montoTotal) }}</strong></td>
                    <td><span class="badge punto" [class]="estados[c.estado].clase">{{ estados[c.estado].texto }}</span>
                      @if (c.ventaId) { <small class="muted" style="display: block">Venta #{{ c.ventaId }}</small> }</td>
                    <td class="right" (click)="$event.stopPropagation()">
                      @if (puedeEditar) {
                        <div class="acciones" style="opacity: 1">
                          @if (c.estado === 'BORRADOR') {
                            <button type="button" class="btn btn-sm" (click)="abrir(c)">Editar</button>
                            <button type="button" class="btn btn-sm" (click)="estado(c, 'ENVIADA')">Enviada</button>
                          }
                          @if (c.estado === 'BORRADOR' || c.estado === 'ENVIADA') {
                            <button type="button" class="btn btn-sm" (click)="estado(c, 'ACEPTADA')">Aceptada</button>
                            <button type="button" class="btn btn-sm btn-fantasma" (click)="estado(c, 'RECHAZADA')">Rechazada</button>
                          }
                          @if (c.estado !== 'CONVERTIDA' && c.estado !== 'RECHAZADA' && !c.vencida) {
                            <button type="button" class="btn btn-sm btn-primario" (click)="convirtiendo.set(c)">Convertir en venta</button>
                          }
                        </div>
                      }
                    </td>
                  </tr>
                  @if (abierta() === c.id) {
                    <tr><td colspan="7" style="background: var(--surface-2)">
                      @for (l of detalle()?.items ?? []; track l.orden) {
                        <div style="display: flex; justify-content: space-between; font-size: 13px; padding: 2px 0">
                          <span>{{ l.cantidad }} {{ l.unidad }} · {{ l.descripcion }}</span><span class="num">{{ soles(l.precio) }} c/u · {{ soles(l.subtotal) }}</span>
                        </div>
                      } @empty { <span class="muted">Cargando…</span> }
                      @if (c.observaciones) { <p class="muted" style="margin: 6px 0 0">{{ c.observaciones }}</p> }
                    </td></tr>
                  }
                }
              </tbody>
            </table>
          </div>
        } @else { <app-vacio icono="documento" titulo="Sin cotizaciones" texto="Crea una propuesta de precios para un cliente." /> }
      </article>
    </div>

    <app-panel [abierto]="panel()" (cerrar)="panel.set(false)" etiqueta="Cotizaciones" [titulo]="editando() ? 'Editar ' + editando()!.numero : 'Nueva cotización'"
      descripcion="Precios sin IGV; el IGV se calcula al guardar.">
      <div class="form-grid">
        <div class="campo completo"><label for="co-c">Cliente</label>
          <select id="co-c" class="control" [value]="cliente()" (change)="cliente.set($any($event.target).value)">
            <option value="">Elige…</option>
            @for (c of clientes(); track c.id) { <option [value]="c.documento">{{ c.nombre }} · {{ c.documento }}</option> }
          </select></div>
        <div class="campo"><label for="co-v">Válida hasta</label><input id="co-v" type="date" class="control" [min]="hoy" [value]="validaHasta()" (change)="validaHasta.set($any($event.target).value)" /></div>
        <div class="campo"><label for="co-o">Observaciones</label><input id="co-o" class="control" maxlength="500" [value]="observaciones()" (input)="observaciones.set($any($event.target).value)" /></div>
        <app-lineas-documento class="completo" [productos]="productos()" [(lineas)]="lineas" />
      </div>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="panel.set(false)">Cancelar</button>
        <button type="button" class="btn btn-primario" [disabled]="guardando()" (click)="guardar()">Guardar</button>
      </ng-container>
    </app-panel>

    <app-panel [abierto]="!!convirtiendo()" (cerrar)="convirtiendo.set(null)" etiqueta="Cotizaciones" titulo="Convertir en venta"
      [descripcion]="convirtiendo() ? convirtiendo()!.numero + ' · ' + convirtiendo()!.cliente + ' · ' + soles(convirtiendo()!.montoTotal) : ''">
      <div class="form-grid">
        <div class="campo completo"><label for="cv-a">Almacén del que sale la mercadería</label>
          <select id="cv-a" class="control" [value]="almacenId() ?? ''" (change)="almacenId.set(+$any($event.target).value || null)">
            <option value="">Principal</option>
            @for (a of almacenes(); track a.id) { <option [value]="a.id">{{ a.codigo }} · {{ a.nombre }}</option> }
          </select></div>
        <p class="completo muted" style="margin: 0">Se emite al contado: boleta si el cliente tiene DNI, factura si tiene RUC. Las ventas al crédito se registran en Ventas.</p>
      </div>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="convirtiendo.set(null)">Cancelar</button>
        <button type="button" class="btn btn-primario" [disabled]="guardando()" (click)="convertir()">Emitir comprobante</button>
      </ng-container>
    </app-panel>
  `
})
export class Cotizaciones {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly puedeEditar = inject(AuthService).puede('cotizaciones.editar');
  protected readonly estados = ESTADOS;
  protected readonly soles = soles;
  protected readonly hoy = hoyIso();

  protected readonly cotizaciones = signal<Cotizacion[]>([]);
  protected readonly productos = signal<Producto[]>([]);
  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly almacenes = signal<Almacen[]>([]);
  protected readonly abierta = signal<number | null>(null);
  private readonly detalles = signal<Record<number, Cotizacion>>({});
  protected readonly detalle = computed(() => {
    const id = this.abierta();
    if (id === null) return null;
    const d = this.detalles()[id];
    if (!d) this.api.cotizaciones.obtener(id).subscribe((c) => this.detalles.update((m) => ({ ...m, [id]: c })));
    return d ?? null;
  });

  protected readonly panel = signal(false);
  protected readonly editando = signal<Cotizacion | null>(null);
  protected readonly cliente = signal('');
  protected readonly validaHasta = signal(hoyIso(15));
  protected readonly observaciones = signal('');
  protected readonly lineas = signal<LineaDocumento[]>([]);
  protected readonly guardando = signal(false);
  protected readonly convirtiendo = signal<Cotizacion | null>(null);
  protected readonly almacenId = signal<number | null>(null);

  constructor() {
    this.cargar();
    this.api.productos.listar().subscribe({ next: (l) => this.productos.set(l.filter((p) => p.activo)), error: () => undefined });
    this.api.clientes.listar().subscribe({ next: (l) => this.clientes.set(l), error: () => undefined });
    this.api.almacenes.listar().subscribe({ next: (l) => this.almacenes.set(l.filter((a) => a.activo)), error: () => undefined });
  }

  private cargar(): void {
    this.detalles.set({});
    this.api.cotizaciones.listar().subscribe({ next: (l) => this.cotizaciones.set(l), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected abrir(c: Cotizacion | null): void {
    this.editando.set(c);
    this.cliente.set(c?.documentoCliente ?? '');
    this.validaHasta.set(c?.validaHasta ?? hoyIso(15));
    this.observaciones.set(c?.observaciones ?? '');
    this.lineas.set([]);
    if (c) this.api.cotizaciones.obtener(c.id).subscribe((d) => this.lineas.set(d.items.map((l) => ({
      productoId: l.productoId, codigo: l.codigo, descripcion: l.descripcion, unidad: l.unidad, cantidad: l.cantidad, precio: l.precio }))));
    this.panel.set(true);
  }

  protected guardar(): void {
    const lineas = this.lineas();
    if (!this.cliente() || !lineas.length || lineas.some((l) => !l.descripcion.trim() || l.cantidad <= 0 || l.precio < 0)) {
      this.toast.error('Elige el cliente y agrega líneas con descripción, cantidad y precio.');
      return;
    }
    const datos = { documentoCliente: this.cliente(), validaHasta: this.validaHasta(), observaciones: this.observaciones().trim() || null, items: lineas };
    const c = this.editando();
    this.guardando.set(true);
    (c ? this.api.cotizaciones.actualizar(c.id, datos) : this.api.cotizaciones.crear(datos)).subscribe({
      next: (r) => {
        this.toast.exito(`Cotización ${r.numero} guardada: ${soles(r.montoTotal)}.`);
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

  protected estado(c: Cotizacion, estado: EstadoCotizacion): void {
    this.api.cotizaciones.cambiarEstado(c.id, estado).subscribe({
      next: (r) => this.cotizaciones.update((l) => l.map((x) => (x.id === r.id ? r : x))),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected async convertir(): Promise<void> {
    const c = this.convirtiendo();
    if (!c) return;
    const ok = await this.confirm.preguntar({ titulo: 'Emitir comprobante', mensaje: `Se enviará a SUNAT el comprobante por ${soles(c.montoTotal)}.`, accion: 'Emitir' });
    if (!ok) return;
    this.guardando.set(true);
    this.api.cotizaciones.convertir(c.id, 'CONTADO', this.almacenId(), null).subscribe({
      next: (v) => {
        this.guardando.set(false);
        this.convirtiendo.set(null);
        this.toast.exito(`Venta ${v.numeroComprobante} emitida.`);
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.toast.error(mensajeDeError(e));
      }
    });
  }

  protected exportar(): void {
    descargarCsv('cotizaciones.csv', [['Número', 'Cliente', 'Documento', 'Fecha', 'Válida hasta', 'Sin IGV', 'IGV', 'Total', 'Estado'],
      ...this.cotizaciones().map((c) => [c.numero, c.cliente, c.documentoCliente, c.fecha, c.validaHasta, c.montoSinIgv, c.igv, c.montoTotal, ESTADOS[c.estado].texto])]);
  }
}
