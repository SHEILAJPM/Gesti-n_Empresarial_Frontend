import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { AuthService } from '../../core/auth/auth.service';
import { Almacen, EstadoOrdenCompra, LineaDocumento, OrdenCompra, Producto, Proveedor } from '../../core/models';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { descargarCsv } from '../../shared/csv';
import { hoyIso, soles } from '../../shared/formato';
import { Icon } from '../../shared/icon';
import { LineasDocumento } from '../../shared/lineas-documento';
import { Panel } from '../../shared/panel';

const ESTADOS: Record<EstadoOrdenCompra, { texto: string; clase: string }> = {
  PENDIENTE: { texto: 'Por aprobar', clase: 'badge-alerta' },
  APROBADA: { texto: 'Aprobada', clase: 'badge-info' },
  RECIBIDA: { texto: 'Recibida', clase: 'badge-exito' },
  ANULADA: { texto: 'Anulada', clase: '' }
};

/* Orden de compra: se pide → otra persona la aprueba (control interno) → al llegar la mercadería con la factura
   se registra la compra y el ingreso al almacén */
@Component({
  selector: 'app-ordenes-compra',
  imports: [DatePipe, PageHeader, Icon, Panel, Vacio, LineasDocumento],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pila">
      <app-page-header seccion="Abastecimiento" titulo="Órdenes de compra"
        descripcion="Quien pide la orden no puede aprobarla. Al recibirla se registran la compra (con su IGV) y el ingreso al almacén.">
        <button type="button" class="btn" [disabled]="!ordenes().length" (click)="exportar()"><app-icon name="bajada" [size]="16" /> Excel</button>
        <button type="button" class="btn btn-primario" (click)="abrir(null)"><app-icon name="mas" [size]="17" /> Nueva orden</button>
      </app-page-header>
      <article class="card entrada">
        @if (ordenes().length) {
          <div class="tabla-contenedor">
            <table class="tabla">
              <thead><tr><th>Número</th><th>Proveedor</th><th>Fecha</th><th>Entrega</th><th class="right">Total</th><th>Estado</th><th class="right"></th></tr></thead>
              <tbody>
                @for (o of ordenes(); track o.id) {
                  <tr>
                    <td class="num"><strong>{{ o.numero }}</strong><small class="muted" style="display: block">{{ o.cantidadItems }} líneas · {{ o.creadaPor }}</small></td>
                    <td>{{ o.proveedor }}<small class="muted" style="display: block">RUC {{ o.rucProveedor }}</small></td>
                    <td class="nowrap">{{ o.fecha | date: 'd MMM y' }}</td>
                    <td class="nowrap">{{ o.fechaEntrega ? (o.fechaEntrega | date: 'd MMM y') : '—' }} @if (o.atrasada) { <span class="badge badge-peligro">atrasada</span> }</td>
                    <td class="right num"><strong>{{ soles(o.montoTotal) }}</strong></td>
                    <td><span class="badge punto" [class]="estados[o.estado].clase">{{ estados[o.estado].texto }}</span>
                      @if (o.aprobadaPor) { <small class="muted" style="display: block">Aprobó {{ o.aprobadaPor }}</small> }</td>
                    <td class="right">
                      <div class="acciones" style="opacity: 1">
                        @if (o.estado === 'PENDIENTE') {
                          <button type="button" class="btn btn-sm" (click)="abrir(o)">Editar</button>
                          <button type="button" class="btn btn-sm btn-primario" (click)="aprobar(o)">Aprobar</button>
                        }
                        @if (o.estado === 'APROBADA') { <button type="button" class="btn btn-sm btn-primario" (click)="abrirRecepcion(o)">Recibir</button> }
                        @if (o.estado === 'PENDIENTE' || o.estado === 'APROBADA') { <button type="button" class="btn btn-sm btn-fantasma" (click)="anular(o)">Anular</button> }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <app-vacio icono="carrito" titulo="Sin órdenes de compra" texto="Pide mercadería a un proveedor." /> }
      </article>
    </div>

    <app-panel [abierto]="panel()" (cerrar)="panel.set(false)" etiqueta="Órdenes de compra" [titulo]="editando() ? 'Editar ' + editando()!.numero : 'Nueva orden de compra'"
      descripcion="Precios sin IGV.">
      <div class="form-grid">
        <div class="campo completo"><label for="oc-p">Proveedor</label>
          <select id="oc-p" class="control" [value]="ruc()" (change)="ruc.set($any($event.target).value)">
            <option value="">Elige…</option>
            @for (p of proveedores(); track p.id) { <option [value]="p.ruc">{{ p.razonSocial }} · {{ p.ruc }}</option> }
          </select></div>
        <div class="campo"><label for="oc-e">Entrega esperada</label><input id="oc-e" type="date" class="control" [value]="entrega()" (change)="entrega.set($any($event.target).value)" /></div>
        <div class="campo"><label for="oc-o">Observaciones</label><input id="oc-o" class="control" maxlength="500" [value]="observaciones()" (input)="observaciones.set($any($event.target).value)" /></div>
        <app-lineas-documento class="completo" [productos]="productos()" [(lineas)]="lineas" />
      </div>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="panel.set(false)">Cancelar</button>
        <button type="button" class="btn btn-primario" [disabled]="guardando()" (click)="guardar()">Guardar</button>
      </ng-container>
    </app-panel>

    <app-panel [abierto]="!!recibiendo()" (cerrar)="recibiendo.set(null)" etiqueta="Órdenes de compra" titulo="Recibir mercadería"
      [descripcion]="recibiendo() ? recibiendo()!.numero + ' · ' + recibiendo()!.proveedor : ''">
      <div class="form-grid">
        <div class="campo"><label for="rc-f">Factura del proveedor</label><input id="rc-f" class="control" placeholder="F001-123" [value]="factura()"
          (input)="factura.set($any($event.target).value.toUpperCase())" /></div>
        <div class="campo"><label for="rc-d">Fecha de la factura</label><input id="rc-d" type="date" class="control" [max]="hoy" [value]="fechaFactura()" (change)="fechaFactura.set($any($event.target).value)" /></div>
        <div class="campo"><label for="rc-m">Monto sin IGV <span class="muted">(si difiere)</span></label><input id="rc-m" type="number" step="0.01" class="control"
          [value]="monto() ?? ''" (input)="monto.set(+$any($event.target).value || null)" /></div>
        <div class="campo"><label for="rc-a">Almacén</label>
          <select id="rc-a" class="control" [value]="almacenId() ?? ''" (change)="almacenId.set(+$any($event.target).value || null)">
            <option value="">Principal</option>
            @for (a of almacenes(); track a.id) { <option [value]="a.id">{{ a.codigo }} · {{ a.nombre }}</option> }
          </select></div>
      </div>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="recibiendo.set(null)">Cancelar</button>
        <button type="button" class="btn btn-primario" [disabled]="guardando()" (click)="recibir()">Registrar recepción</button>
      </ng-container>
    </app-panel>
  `
})
export class OrdenesCompra {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly auth = inject(AuthService);
  protected readonly estados = ESTADOS;
  protected readonly soles = soles;
  protected readonly hoy = hoyIso();

  protected readonly ordenes = signal<OrdenCompra[]>([]);
  protected readonly proveedores = signal<Proveedor[]>([]);
  protected readonly productos = signal<Producto[]>([]);
  protected readonly almacenes = signal<Almacen[]>([]);
  protected readonly panel = signal(false);
  protected readonly editando = signal<OrdenCompra | null>(null);
  protected readonly ruc = signal('');
  protected readonly entrega = signal(hoyIso(7));
  protected readonly observaciones = signal('');
  protected readonly lineas = signal<LineaDocumento[]>([]);
  protected readonly guardando = signal(false);
  protected readonly recibiendo = signal<OrdenCompra | null>(null);
  protected readonly factura = signal('');
  protected readonly fechaFactura = signal(hoyIso());
  protected readonly monto = signal<number | null>(null);
  protected readonly almacenId = signal<number | null>(null);

  constructor() {
    this.cargar();
    if (this.auth.puede('proveedores.ver')) this.api.proveedores.listar().subscribe({ next: (l) => this.proveedores.set(l), error: () => undefined });
    if (this.auth.puede('productos.ver') || this.auth.puede('inventario.ver')) {
      this.api.productos.listar().subscribe({ next: (l) => this.productos.set(l.filter((p) => p.activo)), error: () => undefined });
    }
    this.api.almacenes.listar().subscribe({ next: (l) => this.almacenes.set(l.filter((a) => a.activo)), error: () => undefined });
  }

  private cargar(): void {
    this.api.ordenesCompra.listar().subscribe({ next: (l) => this.ordenes.set(l), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected abrir(o: OrdenCompra | null): void {
    this.editando.set(o);
    this.ruc.set(o?.rucProveedor ?? '');
    this.entrega.set(o?.fechaEntrega ?? hoyIso(7));
    this.observaciones.set(o?.observaciones ?? '');
    this.lineas.set([]);
    if (o) this.api.ordenesCompra.obtener(o.id).subscribe((d) => this.lineas.set(d.items.map((l) => ({
      productoId: l.productoId, codigo: l.codigo, descripcion: l.descripcion, unidad: l.unidad, cantidad: l.cantidad, precio: l.precio }))));
    this.panel.set(true);
  }

  protected guardar(): void {
    const lineas = this.lineas();
    if (!this.ruc() || !lineas.length || lineas.some((l) => !l.descripcion.trim() || l.cantidad <= 0)) {
      this.toast.error('Elige el proveedor y agrega líneas con descripción y cantidad.');
      return;
    }
    const datos = { rucProveedor: this.ruc(), fechaEntrega: this.entrega() || null, observaciones: this.observaciones().trim() || null, items: lineas };
    const o = this.editando();
    this.guardando.set(true);
    (o ? this.api.ordenesCompra.actualizar(o.id, datos) : this.api.ordenesCompra.crear(datos)).subscribe({
      next: (r) => {
        this.toast.exito(`Orden ${r.numero} guardada. Otra persona debe aprobarla.`);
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

  private reemplazar(o: OrdenCompra): void {
    this.ordenes.update((l) => l.map((x) => (x.id === o.id ? o : x)));
  }

  protected aprobar(o: OrdenCompra): void {
    this.api.ordenesCompra.aprobar(o.id).subscribe({
      next: (r) => { this.reemplazar(r); this.toast.exito(`Orden ${r.numero} aprobada.`); },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected async anular(o: OrdenCompra): Promise<void> {
    const ok = await this.confirm.preguntar({ titulo: 'Anular orden', mensaje: `La orden ${o.numero} no se podrá recibir.`, accion: 'Anular', peligro: true });
    if (!ok) return;
    this.api.ordenesCompra.anular(o.id).subscribe({ next: (r) => this.reemplazar(r), error: (e) => this.toast.error(mensajeDeError(e)) });
  }

  protected abrirRecepcion(o: OrdenCompra): void {
    this.factura.set('');
    this.fechaFactura.set(hoyIso());
    this.monto.set(null);
    this.almacenId.set(o.almacenId);
    this.recibiendo.set(o);
  }

  protected recibir(): void {
    const o = this.recibiendo();
    if (!o) return;
    if (!/^F\d{3}-\d{1,10}$/.test(this.factura())) {
      this.toast.error('La factura debe tener el formato F001-123.');
      return;
    }
    this.guardando.set(true);
    this.api.ordenesCompra.recibir(o.id, { numeroFactura: this.factura(), fechaFactura: this.fechaFactura(), montoSinIgv: this.monto(), almacenId: this.almacenId() })
      .subscribe({
        next: (r) => {
          this.reemplazar(r);
          this.guardando.set(false);
          this.recibiendo.set(null);
          this.toast.exito('Recepción registrada: compra e ingreso al almacén creados.');
        },
        error: (e) => {
          this.guardando.set(false);
          this.toast.error(mensajeDeError(e));
        }
      });
  }

  protected exportar(): void {
    descargarCsv('ordenes-compra.csv', [['Número', 'Proveedor', 'RUC', 'Fecha', 'Entrega', 'Sin IGV', 'IGV', 'Total', 'Estado'],
      ...this.ordenes().map((o) => [o.numero, o.proveedor, o.rucProveedor, o.fecha, o.fechaEntrega, o.montoSinIgv, o.igv, o.montoTotal, ESTADOS[o.estado].texto])]);
  }
}
