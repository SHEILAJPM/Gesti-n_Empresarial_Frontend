import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { AuthService } from '../../core/auth/auth.service';
import { Almacen, MovimientoStock, ProductoStock, SedeDetalle } from '../../core/models';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { Icon } from '../../shared/icon';
import { Panel } from '../../shared/panel';
import { Qr, qrSvg } from '../../shared/qr';
import { EscanerCamara } from '../../shared/escaner-camara';
import { StatCard } from '../../shared/stat-card';
import { ConteoAlmacen } from './conteo-almacen';

interface LineaAlmacen { producto: ProductoStock; stock: number; }
interface Lectura { ok: boolean; texto: string; producto?: ProductoStock; }

/* Almacenes: el stock se lleva por almacén; las ventas y las compras eligen de cuál sale o a cuál entra.
   Cada almacén tiene un QR (enlace a esta pantalla con ?almacen=CODIGO) para pegar en la puerta o los estantes:
   al leerlo con el celular se abre su ficha con el stock que guarda. */
@Component({
  selector: 'app-almacenes',
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe, RouterLink, PageHeader, Icon, Panel, Vacio, Qr, StatCard, EscanerCamara, ConteoAlmacen],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pila">
      <app-page-header seccion="Abastecimiento" titulo="Almacenes" descripcion="El stock se controla por almacén. Pega su QR en la entrada para consultarlo con el celular.">
        <button type="button" class="btn" (click)="abrirEscaner()"><app-icon name="camara" [size]="17" /> Escanear QR</button>
        <button type="button" class="btn" [disabled]="!activos().length" (click)="imprimir(activos())"><app-icon name="documento" [size]="17" /> Imprimir QR</button>
        @if (puedeEditar) { <button type="button" class="btn btn-primario" (click)="abrir(null)"><app-icon name="mas" [size]="17" /> Nuevo almacén</button> }
      </app-page-header>

      <section class="grid-kpi escalonado">
        <app-stat-card style="--i: 0" titulo="Almacenes activos" [valor]="activos().length" formato="entero" icono="edificio" [cargando]="cargando()"
          [detalle]="'de ' + almacenes().length + ' registrados'" />
        <app-stat-card style="--i: 1" titulo="Productos con stock" [valor]="productosConStock()" formato="entero" icono="bandeja" tono="info"
          [cargando]="cargando()" detalle="en todos los almacenes" />
        <app-stat-card style="--i: 2" titulo="Unidades almacenadas" [valor]="unidadesTotales()" formato="entero" icono="carrito" tono="exito"
          [cargando]="cargando()" [detalle]="verInventario ? 'suma de existencias' : 'sin permiso de inventario'" />
        <app-stat-card style="--i: 3" titulo="Almacenes vacíos" [valor]="vacios()" formato="entero" icono="alerta" tono="alerta"
          [cargando]="cargando()" detalle="activos sin mercadería" />
      </section>

      <article class="card entrada">
        <div class="filtros">
          <div class="control-icono busqueda">
            <app-icon name="buscar" [size]="16" />
            <input #b class="control" placeholder="Buscar por código, nombre, dirección o sede…" [value]="busqueda()" (input)="busqueda.set(b.value)" />
          </div>
        </div>
        @if (cargando()) {
          <div class="card-cuerpo pila">@for (i of [1, 2, 3]; track i) { <div class="skeleton" style="height: 52px"></div> }</div>
        } @else if (filtrados().length) {
          <div class="tabla-contenedor">
            <table class="tabla">
              <thead><tr><th>QR</th><th>Código</th><th>Almacén</th><th>Sede</th><th>Ocupación</th><th>Estado</th><th class="right"></th></tr></thead>
              <tbody>
                @for (a of filtrados(); track a.id) {
                  <tr class="fila" [style.opacity]="a.activo ? 1 : 0.6" (click)="verDetalle(a)">
                    <td><button type="button" class="qr-mini" (click)="$event.stopPropagation(); verDetalle(a)" [attr.aria-label]="'Ver QR de ' + a.nombre">
                      <app-qr [texto]="enlace(a)" [tamano]="44" /></button></td>
                    <td class="num"><strong>{{ a.codigo }}</strong></td>
                    <td>{{ a.nombre }} @if (a.principal) { <span class="badge badge-info">principal</span> }
                      <small class="muted" style="display: block">{{ a.direccion || '—' }}</small></td>
                    <td>{{ nombreSede(a.sedeId) }}</td>
                    <td class="ocupacion">
                      <div class="barra"><span [style.width.%]="porcentaje(a)"></span></div>
                      <small class="muted num">{{ a.productosConStock }} productos
                        @if (verInventario) { · {{ unidadesDe(a.id) | number: '1.0-2' }} u. }</small>
                    </td>
                    <td><span class="badge punto" [class.badge-exito]="a.activo">{{ a.activo ? 'Activo' : 'Inactivo' }}</span></td>
                    <td class="right" (click)="$event.stopPropagation()">
                      <div class="acciones" style="opacity: 1">
                        <button type="button" class="btn btn-sm btn-fantasma" (click)="imprimir([a])" title="Imprimir etiqueta QR" aria-label="Imprimir etiqueta QR">
                          <app-icon name="documento" [size]="14" /></button>
                        @if (puedeEditar) {
                          <button type="button" class="btn btn-sm" (click)="abrir(a)"><app-icon name="editar" [size]="14" /> Editar</button>
                          @if (!a.principal) { <button type="button" class="btn btn-sm btn-fantasma" (click)="cambiarEstado(a)">{{ a.activo ? 'Desactivar' : 'Activar' }}</button> }
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (almacenes().length) {
          <app-vacio icono="buscar" titulo="Sin resultados" texto="Ningún almacén coincide con la búsqueda." />
        } @else { <app-vacio icono="edificio" titulo="Sin almacenes" texto="Crea el primer almacén." /> }
      </article>
    </div>

    <!-- Ficha del almacén: QR y stock que guarda -->
    <app-panel [abierto]="!!detalle()" (cerrar)="detalle.set(null)" etiqueta="Almacén" [titulo]="detalle()?.nombre ?? ''" [ancho]="600"
      [descripcion]="detalle() ? detalle()!.codigo + ' · ' + nombreSede(detalle()!.sedeId) : ''">
      @if (detalle(); as a) {
        <div class="pila">
          <section class="ficha-qr">
            <app-qr [texto]="enlace(a)" [tamano]="168" />
            <div class="pila-sm">
              <strong class="codigo-grande mono">{{ a.codigo }}</strong>
              <span class="muted">{{ a.direccion || 'Sin dirección registrada' }}</span>
              <div class="chips">
                @if (a.principal) { <span class="badge badge-info">principal</span> }
                <span class="badge punto" [class.badge-exito]="a.activo">{{ a.activo ? 'Activo' : 'Inactivo' }}</span>
              </div>
              <small class="muted">Escanéalo con la cámara del celular para abrir esta ficha.</small>
              <div class="chips">
                <button type="button" class="btn btn-sm" (click)="imprimir([a])"><app-icon name="documento" [size]="14" /> Imprimir</button>
                <button type="button" class="btn btn-sm" (click)="descargar(a)"><app-icon name="bajada" [size]="14" /> SVG</button>
                <button type="button" class="btn btn-sm btn-fantasma" (click)="copiar(a)">Copiar enlace</button>
              </div>
            </div>
          </section>

          @if (verInventario) {
            <div class="resumen">
              <div><span class="muted">Productos</span><strong class="num">{{ lineas().length }}</strong></div>
              <div><span class="muted">Unidades</span><strong class="num">{{ unidadesDe(a.id) | number: '1.0-2' }}</strong></div>
              <div><span class="muted">Stock bajo</span><strong class="num" [class.peligro]="bajos()">{{ bajos() }}</strong></div>
            </div>
            <div class="chips">
              @if (puedeMover && a.activo) {
                <button type="button" class="btn btn-sm btn-primario" (click)="conteo.set(a)"><app-icon name="tareas" [size]="14" /> Conteo físico</button>
                @if (activos().length > 1 && lineas().length) {
                  <button type="button" class="btn btn-sm" (click)="trasladarDesde(a.id, null)"><app-icon name="camion" [size]="14" /> Trasladar</button>
                }
              }
              <a class="btn btn-sm btn-fantasma" routerLink="/inventario">Ir a inventario</a>
              <a class="btn btn-sm btn-fantasma" routerLink="/etiquetas">Etiquetas de productos</a>
            </div>

            <nav class="pestanas" role="tablist">
              <button type="button" role="tab" [class.activa]="pestana() === 'stock'" [attr.aria-selected]="pestana() === 'stock'" (click)="pestana.set('stock')">
                Stock <span class="contador num">{{ lineas().length }}</span></button>
              <button type="button" role="tab" [class.activa]="pestana() === 'movimientos'" [attr.aria-selected]="pestana() === 'movimientos'"
                (click)="verMovimientos()">Movimientos</button>
            </nav>

            @if (pestana() === 'stock') {
              <div class="control-icono busqueda">
                <app-icon name="buscar" [size]="16" />
                <input #bd class="control" placeholder="Buscar producto en este almacén…" [value]="busquedaDetalle()" (input)="busquedaDetalle.set(bd.value)" />
              </div>
              @if (lineasFiltradas().length) {
                <table class="tabla">
                  <thead><tr><th>Producto</th><th class="right">Stock aquí</th><th>Estado</th>@if (puedeMover) { <th></th> }</tr></thead>
                  <tbody>
                    @for (l of lineasFiltradas(); track l.producto.id) {
                      <tr>
                        <td><strong>{{ l.producto.descripcion }}</strong><small class="muted mono" style="display: block">{{ l.producto.codigo }}</small></td>
                        <td class="right num">{{ l.stock | number: '1.0-3' }} <small class="muted">{{ l.producto.unidad }}</small></td>
                        <td><span class="badge" [class.badge-alerta]="l.producto.estado === 'BAJO'" [class.badge-exito]="l.producto.estado === 'NORMAL'">
                          {{ l.producto.estado === 'BAJO' ? 'Bajo mínimo' : 'Normal' }}</span></td>
                        @if (puedeMover) {
                          <td class="right">@if (a.activo && activos().length > 1) {
                            <button type="button" class="btn btn-sm btn-fantasma" (click)="trasladarDesde(a.id, l.producto.id)" title="Trasladar a otro almacén"
                              [attr.aria-label]="'Trasladar ' + l.producto.descripcion"><app-icon name="camion" [size]="14" /></button>
                          }</td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              } @else {
                <app-vacio icono="bandeja" titulo="Sin mercadería" [texto]="busquedaDetalle() ? 'Ningún producto coincide.' : 'Este almacén no tiene stock.'" />
              }
            } @else {
              @if (cargandoMovimientos()) {
                <div class="pila">@for (i of [1, 2, 3]; track i) { <div class="skeleton" style="height: 44px"></div> }</div>
              } @else if (movimientos().length) {
                <ul class="historial">
                  @for (m of movimientos(); track m.id) {
                    <li>
                      <span class="signo" [class.entrada]="m.tipo === 'ENTRADA'">{{ m.tipo === 'ENTRADA' ? '+' : '−' }}{{ m.cantidad | number: '1.0-3' }}</span>
                      <div class="historial-texto">
                        <strong>{{ m.producto }}</strong>
                        <small class="muted">{{ m.motivoTexto }}@if (m.referencia) { · {{ m.referencia }} }</small>
                        <small class="muted">{{ m.fecha | date: 'dd/MM/yyyy HH:mm' }}@if (m.registradoPor) { · {{ m.registradoPor }} }</small>
                      </div>
                      <span class="saldo num" title="Saldo en este almacén">{{ m.saldoAlmacen ?? m.saldo | number: '1.0-3' }}</span>
                    </li>
                  }
                </ul>
                <small class="muted">Últimos {{ movimientos().length }} movimientos. El kárdex completo está en Inventario.</small>
              } @else {
                <app-vacio icono="historial" titulo="Sin movimientos" texto="Aquí aparecerán los ingresos, salidas, traslados y ajustes de este almacén." />
              }
            }
          }
        </div>
      }
    </app-panel>

    <!-- Escáner: lee el QR de un almacén o el código de un producto -->
    <app-panel [abierto]="escaner()" (cerrar)="cerrarEscaner()" etiqueta="Almacenes" titulo="Escanear QR"
      descripcion="Apunta al QR de un almacén para abrir su ficha, o al código de un producto para ver en qué almacén está.">
      <div class="pila">
        @if (escaner()) { <app-escaner-camara (leido)="interpretar($event)" /> }
        <form class="manual" (submit)="$event.preventDefault(); interpretar(m.value); m.value = ''">
          <input #m class="control mono" placeholder="O escribe / usa el lector: código y Enter" autocomplete="off" />
          <button type="submit" class="btn">Buscar</button>
        </form>
        @if (lectura(); as r) {
          <p class="mensaje" [class.ok]="r.ok" [class.error]="!r.ok">{{ r.texto }}</p>
          @if (r.producto?.porAlmacen?.length) {
            <ul class="ubicaciones">
              @for (u of r.producto!.porAlmacen!; track u.almacenId) {
                <li><button type="button" class="btn btn-sm btn-fantasma" (click)="irA(u.almacenId)">{{ u.almacen }}</button>
                  <span class="chips">
                    <strong class="num">{{ u.stock | number: '1.0-3' }} {{ r.producto!.unidad }}</strong>
                    @if (puedeMover && activos().length > 1) {
                      <button type="button" class="btn btn-sm" (click)="trasladarDesde(u.almacenId, r.producto!.id)">Trasladar</button>
                    }
                  </span></li>
              }
            </ul>
          }
        }
      </div>
    </app-panel>

    <!-- Traslado entre almacenes -->
    <app-panel [abierto]="!!traslado()" (cerrar)="traslado.set(null)" etiqueta="Traslado" titulo="Trasladar mercadería"
      [descripcion]="origenTraslado() ? 'Sale de ' + origenTraslado()!.nombre : ''">
      @if (origenTraslado(); as o) {
        <form id="f-tras" class="form-grid" [formGroup]="formTraslado" (ngSubmit)="trasladar()" novalidate>
          <div class="campo completo"><label for="tr-p">Producto</label>
            <select id="tr-p" class="control" formControlName="productoId">
              <option [ngValue]="null" disabled>Elige el producto</option>
              @for (l of stockDe(o.id); track l.producto.id) {
                <option [ngValue]="l.producto.id">{{ l.producto.descripcion }} — hay {{ l.stock | number: '1.0-3' }} {{ l.producto.unidad }}</option>
              }
            </select></div>
          <div class="campo"><label for="tr-c">Cantidad</label>
            <input id="tr-c" type="number" class="control num" min="0.001" step="any" formControlName="cantidad" />
            @if (disponibleTraslado() !== null) {
              <small class="muted">Disponible: {{ disponibleTraslado() | number: '1.0-3' }}
                <button type="button" class="enlace" (click)="formTraslado.controls.cantidad.setValue(disponibleTraslado()!)">todo</button></small>
            }</div>
          <div class="campo"><label for="tr-d">Destino</label>
            <select id="tr-d" class="control" formControlName="destinoId">
              <option [ngValue]="null" disabled>Elige el almacén</option>
              @for (d of activos(); track d.id) { @if (d.id !== o.id) { <option [ngValue]="d.id">{{ d.nombre }}</option> } }
            </select></div>
          <div class="campo completo"><label for="tr-o">Observación (opcional)</label>
            <input id="tr-o" class="control" maxlength="200" formControlName="observacion" placeholder="Ej.: reposición de tienda" /></div>
        </form>
      }
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="traslado.set(null)">Cancelar</button>
        <button type="submit" form="f-tras" class="btn btn-primario" [disabled]="guardando()">Trasladar</button>
      </ng-container>
    </app-panel>

    <!-- Conteo físico -->
    <app-panel [abierto]="!!conteo()" (cerrar)="conteo.set(null)" etiqueta="Conteo físico" [titulo]="conteo()?.nombre ?? ''" [ancho]="640"
      descripcion="Escanea cada unidad o corrige las cantidades. Al registrar se ajusta solo lo que no cuadra.">
      @if (conteo(); as a) {
        <app-conteo-almacen [almacen]="a" [productos]="productos()" (registrado)="conteoRegistrado()" />
      }
    </app-panel>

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
        @if (editando(); as e) {
          <small class="muted completo">Si cambias el código, vuelve a imprimir el QR: el de {{ e.codigo }} dejará de abrir este almacén.</small>
        }
      </form>
      <ng-container ngProjectAs="[pie]">
        <button type="button" class="btn" (click)="panel.set(false)">Cancelar</button>
        <button type="submit" form="f-alm" class="btn btn-primario" [disabled]="guardando()">Guardar</button>
      </ng-container>
    </app-panel>
  `,
  styles: `
    .filtros { padding: 14px 16px; border-bottom: 1px solid var(--border); }
    .fila { cursor: pointer; }
    .qr-mini { padding: 3px; border: 1px solid var(--border); border-radius: 9px; background: #fff; cursor: pointer; line-height: 0;
      transition: transform .2s ease; }
    .qr-mini:hover { transform: scale(1.08); }
    .ocupacion { min-width: 150px; }
    .barra { height: 6px; border-radius: 99px; background: var(--surface-2); overflow: hidden; margin-bottom: 4px; }
    .barra span { display: block; height: 100%; border-radius: inherit; background: var(--brand); transition: width .6s ease; }
    .ficha-qr { display: flex; gap: 20px; align-items: center; padding: 16px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface-2); }
    .ficha-qr app-qr { padding: 8px; background: #fff; border-radius: 12px; flex-shrink: 0; }
    .pila-sm { display: flex; flex-direction: column; gap: 6px; }
    .codigo-grande { font-size: 22px; letter-spacing: .04em; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .resumen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .resumen div { display: flex; flex-direction: column; padding: 10px 12px; border: 1px solid var(--border); border-radius: 12px; font-size: 12.5px; }
    .resumen strong { font-size: 20px; }
    .resumen .peligro { color: var(--accent); }
    .pestanas { display: flex; gap: 4px; border-bottom: 1px solid var(--border); }
    .pestanas button { padding: 8px 12px; border: 0; border-bottom: 2px solid transparent; background: none; font: inherit; font-size: 13.5px;
      font-weight: 600; color: var(--ink-3); cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
    .pestanas button.activa { color: var(--brand); border-bottom-color: var(--brand); }
    .contador { font-size: 11.5px; padding: 1px 7px; border-radius: 99px; background: var(--surface-2); }
    .historial { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
    .historial li { display: flex; gap: 12px; align-items: center; padding: 10px 4px; border-bottom: 1px solid var(--border); }
    .historial-texto { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .signo { min-width: 64px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--danger); }
    .signo.entrada { color: var(--success); }
    .saldo { font-weight: 600; color: var(--ink-2); }
    .enlace { border: 0; background: none; padding: 0 0 0 4px; color: var(--brand); font: inherit; cursor: pointer; text-decoration: underline; }
    .manual { display: flex; gap: 8px; }
    .manual input { flex: 1; }
    .mensaje { margin: 0; padding: 10px 12px; border-radius: 10px; font-size: 14px; font-weight: 600; }
    .mensaje.ok { background: var(--success-soft); color: var(--success); }
    .mensaje.error { background: var(--danger-soft); color: var(--danger); }
    .ubicaciones { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
    .ubicaciones li { display: flex; justify-content: space-between; align-items: center; padding: 4px 8px; border-bottom: 1px solid var(--border); }
    @media (max-width: 560px) { .ficha-qr { flex-direction: column; text-align: center; } .ficha-qr .chips { justify-content: center; } }
  `
})
export class Almacenes {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  protected readonly puedeEditar = this.auth.puede('almacenes.editar');
  protected readonly verInventario = this.auth.puede('inventario.ver');

  /* ?almacen=CODIGO: lo pone el QR impreso; abre la ficha de ese almacén */
  readonly almacen = input<string>();

  protected readonly almacenes = signal<Almacen[]>([]);
  protected readonly productos = signal<ProductoStock[]>([]);
  protected readonly sedes = signal<SedeDetalle[]>([]);
  protected readonly cargando = signal(true);
  protected readonly busqueda = signal('');
  protected readonly panel = signal(false);
  protected readonly editando = signal<Almacen | null>(null);
  protected readonly guardando = signal(false);
  protected readonly detalle = signal<Almacen | null>(null);
  protected readonly busquedaDetalle = signal('');
  protected readonly escaner = signal(false);
  protected readonly lectura = signal<Lectura | null>(null);
  private qrAbierto = '';
  private readonly camara = viewChild(EscanerCamara);

  protected readonly puedeMover = this.auth.puede('inventario.mover');
  protected readonly pestana = signal<'stock' | 'movimientos'>('stock');
  protected readonly movimientos = signal<MovimientoStock[]>([]);
  protected readonly cargandoMovimientos = signal(false);
  protected readonly conteo = signal<Almacen | null>(null);

  /* Traslado: guarda el id del almacén de origen */
  protected readonly traslado = signal<number | null>(null);
  protected readonly formTraslado = inject(NonNullableFormBuilder).group({
    productoId: [null as number | null, Validators.required],
    cantidad: [null as number | null, [Validators.required, Validators.min(0.001)]],
    destinoId: [null as number | null, Validators.required],
    observacion: ['']
  });
  protected readonly origenTraslado = computed(() => this.almacenes().find((a) => a.id === this.traslado()) ?? null);
  private readonly productoTraslado = toSignal(this.formTraslado.controls.productoId.valueChanges, { initialValue: null });
  protected readonly disponibleTraslado = computed(() => {
    const id = this.productoTraslado();
    const origen = this.traslado();
    if (id === null || origen === null) return null;
    return this.stockDe(origen).find((l) => l.producto.id === id)?.stock ?? 0;
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    codigo: ['', [Validators.required, Validators.pattern(/^[A-Z0-9-]{2,20}$/)]],
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    direccion: [''],
    sedeId: [null as number | null]
  });

  protected readonly activos = computed(() => this.almacenes().filter((a) => a.activo));
  protected readonly vacios = computed(() => this.activos().filter((a) => !a.productosConStock).length);
  protected readonly productosConStock = computed(() => this.verInventario
    ? this.productos().filter((p) => p.stock > 0).length
    : Math.max(0, ...this.almacenes().map((a) => a.productosConStock)));
  private readonly unidades = computed(() => {
    const m = new Map<number, number>();
    for (const p of this.productos()) for (const u of p.porAlmacen ?? []) m.set(u.almacenId, (m.get(u.almacenId) ?? 0) + Number(u.stock));
    return m;
  });
  protected readonly unidadesTotales = computed(() => [...this.unidades().values()].reduce((s, n) => s + n, 0));
  private readonly maxProductos = computed(() => Math.max(1, ...this.almacenes().map((a) => a.productosConStock)));

  protected readonly filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    if (!q) return this.almacenes();
    return this.almacenes().filter((a) => [a.codigo, a.nombre, a.direccion ?? '', this.nombreSede(a.sedeId)].some((t) => t.toLowerCase().includes(q)));
  });

  protected readonly lineas = computed<LineaAlmacen[]>(() => {
    const a = this.detalle();
    return a ? this.stockDe(a.id) : [];
  });
  protected readonly bajos = computed(() => this.lineas().filter((l) => l.producto.estado === 'BAJO').length);
  protected readonly lineasFiltradas = computed(() => {
    const q = this.busquedaDetalle().trim().toLowerCase();
    return q ? this.lineas().filter((l) => `${l.producto.codigo} ${l.producto.descripcion} ${l.producto.codigoBarras ?? ''}`.toLowerCase().includes(q)) : this.lineas();
  });

  constructor() {
    this.cargar();
    if (this.auth.puede('sedes.ver')) this.api.sedes.listar().subscribe({ next: (l) => this.sedes.set(l), error: () => undefined });

    // Abre la ficha que pide el QR en cuanto llegan los almacenes
    effect(() => {
      const codigo = this.almacen()?.toUpperCase();
      const lista = this.almacenes();
      if (!codigo || codigo === this.qrAbierto || !lista.length) return;
      this.qrAbierto = codigo;
      const a = lista.find((x) => x.codigo === codigo);
      if (a) this.verDetalle(a);
      else this.toast.error(`No existe el almacén ${codigo}.`);
    });
  }

  protected nombreSede(id: number | null): string {
    return id ? (this.sedes().find((s) => s.id === id)?.nombre ?? `Sede ${id}`) : '—';
  }

  protected enlace(a: Almacen): string {
    return `${location.origin}/almacenes?almacen=${encodeURIComponent(a.codigo)}`;
  }

  protected unidadesDe(id: number): number {
    return this.unidades().get(id) ?? 0;
  }

  /* Productos con stock en un almacén, por nombre */
  protected stockDe(almacenId: number): LineaAlmacen[] {
    return this.productos()
      .map((producto) => ({ producto, stock: Number(producto.porAlmacen?.find((u) => u.almacenId === almacenId)?.stock ?? 0) }))
      .filter((l) => l.stock > 0)
      .sort((x, y) => x.producto.descripcion.localeCompare(y.producto.descripcion));
  }

  protected porcentaje(a: Almacen): number {
    return (a.productosConStock / this.maxProductos()) * 100;
  }

  private cargar(): void {
    this.api.almacenes.listar().subscribe({
      next: (l) => {
        this.almacenes.set(l);
        this.cargando.set(false);
        const d = this.detalle();
        if (d) this.detalle.set(l.find((x) => x.id === d.id) ?? null);
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.cargando.set(false);
      }
    });
    if (this.verInventario) this.api.inventario.listar().subscribe({ next: (l) => this.productos.set(l), error: () => undefined });
  }

  protected verDetalle(a: Almacen): void {
    this.busquedaDetalle.set('');
    this.pestana.set('stock');
    this.movimientos.set([]);
    this.detalle.set(a);
  }

  protected verMovimientos(): void {
    this.pestana.set('movimientos');
    this.cargarMovimientos();
  }

  private cargarMovimientos(): void {
    const a = this.detalle();
    if (!a || !this.verInventario) return;
    this.cargandoMovimientos.set(true);
    this.api.inventario.movimientosAlmacen(a.id).subscribe({
      next: (l) => {
        if (this.detalle()?.id === a.id) this.movimientos.set(l);
        this.cargandoMovimientos.set(false);
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.cargandoMovimientos.set(false);
      }
    });
  }

  /* Abre el traslado desde un almacén, con el producto ya elegido si se conoce */
  protected trasladarDesde(origenId: number, productoId: number | null): void {
    const otros = this.activos().filter((a) => a.id !== origenId);
    this.formTraslado.reset({
      productoId,
      cantidad: null,
      destinoId: otros.length === 1 ? otros[0].id : null,
      observacion: ''
    });
    this.escaner.set(false);
    this.traslado.set(origenId);
  }

  protected trasladar(): void {
    const origen = this.traslado();
    const v = this.formTraslado.getRawValue();
    if (origen === null || this.formTraslado.invalid || v.productoId === null || v.cantidad === null || v.destinoId === null) {
      this.formTraslado.markAllAsTouched();
      this.toast.error('Elige el producto, la cantidad y el almacén de destino.');
      return;
    }
    const disponible = this.disponibleTraslado() ?? 0;
    if (v.cantidad > disponible) {
      this.toast.error(`Solo hay ${disponible} en ${this.origenTraslado()?.nombre}.`);
      return;
    }
    this.guardando.set(true);
    this.api.inventario.registrar({
      operacion: 'TRASLADO',
      almacenId: origen,
      almacenDestinoId: v.destinoId,
      observacion: v.observacion.trim() || null,
      lineas: [{ productoId: v.productoId, cantidad: v.cantidad }]
    }).subscribe({
      next: () => {
        const destino = this.almacenes().find((a) => a.id === v.destinoId)?.nombre ?? 'el destino';
        this.toast.exito(`Traslado registrado hacia ${destino}.`);
        this.guardando.set(false);
        this.traslado.set(null);
        this.recargarTrasMovimiento();
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.guardando.set(false);
      }
    });
  }

  protected conteoRegistrado(): void {
    this.conteo.set(null);
    this.recargarTrasMovimiento();
  }

  /* Tras un traslado o ajuste: stock, ocupación e historial al día */
  private recargarTrasMovimiento(): void {
    this.cargar();
    if (this.pestana() === 'movimientos') this.cargarMovimientos();
  }

  protected irA(id: number): void {
    const a = this.almacenes().find((x) => x.id === id);
    if (!a) return;
    this.cerrarEscaner();
    this.verDetalle(a);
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

  /* ---------- QR: imprimir, descargar, copiar ---------- */

  /* Hoja A4 con una etiqueta por almacén (2 columnas), lista para imprimir y pegar en la entrada */
  protected imprimir(lista: Almacen[]): void {
    const etiquetas = lista.map((a) => `<div class="etiqueta">
        ${qrSvg(this.enlace(a), 190)}
        <div class="codigo">${this.escapar(a.codigo)}</div>
        <div class="nombre">${this.escapar(a.nombre)}</div>
        <div class="dir">${this.escapar(a.direccion ?? '')}</div>
      </div>`).join('');
    const ventana = window.open('', '_blank');
    if (!ventana) {
      this.toast.error('El navegador bloqueó la ventana de impresión: permite las ventanas emergentes.');
      return;
    }
    ventana.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>QR de almacenes</title><style>
      body { font-family: Arial, sans-serif; margin: 10mm; }
      .hoja { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; }
      .etiqueta { border: 1.5px dashed #999; border-radius: 4mm; padding: 6mm; text-align: center; break-inside: avoid; }
      .codigo { font-size: 26px; font-weight: 700; letter-spacing: 2px; margin-top: 3mm; }
      .nombre { font-size: 15px; margin-top: 1mm; }
      .dir { font-size: 11px; color: #555; margin-top: 1mm; min-height: 13px; }
      @media print { .etiqueta { border-color: #ccc; } }
    </style></head><body><div class="hoja">${etiquetas}</div>
    <script>window.onload = () => { window.print(); }<\/script></body></html>`);
    ventana.document.close();
  }

  protected descargar(a: Almacen): void {
    const url = URL.createObjectURL(new Blob([qrSvg(this.enlace(a), 512)], { type: 'image/svg+xml' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `qr-${a.codigo}.svg`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected copiar(a: Almacen): void {
    navigator.clipboard.writeText(this.enlace(a)).then(
      () => this.toast.exito('Enlace copiado.'),
      () => this.toast.error('No se pudo copiar el enlace.')
    );
  }

  /* ---------- Escáner ---------- */

  protected abrirEscaner(): void {
    this.lectura.set(null);
    this.escaner.set(true);
  }

  /* Al cerrarse el panel desaparece el escáner y la cámara se apaga sola */
  protected cerrarEscaner(): void {
    this.escaner.set(false);
  }

  /* Acepta el enlace del QR de un almacén, su código suelto, o el código / código de barras de un producto */
  protected interpretar(texto: string): void {
    let codigo = texto.trim();
    if (!codigo) return;
    try {
      codigo = new URL(codigo).searchParams.get('almacen') ?? codigo;
    } catch {
      /* no es un enlace: se usa tal cual */
    }
    const a = this.almacenes().find((x) => x.codigo === codigo.toUpperCase());
    if (a) {
      this.camara()?.avisar(true);
      this.irA(a.id);
      return;
    }
    const p = this.productos().find((x) => x.codigo === codigo || x.codigoBarras === codigo);
    if (p) {
      const donde = (p.porAlmacen ?? []).filter((u) => Number(u.stock) > 0);
      this.lectura.set({
        ok: true,
        texto: donde.length ? `${p.descripcion}: está en ${donde.length} almacén(es)` : `${p.descripcion}: sin stock en ningún almacén`,
        producto: { ...p, porAlmacen: donde }
      });
      this.camara()?.avisar(true);
      return;
    }
    this.lectura.set({ ok: false, texto: `“${codigo}” no es un almacén ni un producto registrado.` });
    this.camara()?.avisar(false);
  }

  private escapar(t: string): string {
    return t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  }
}
