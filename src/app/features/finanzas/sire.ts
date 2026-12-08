import { DatePipe, TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { forkJoin, of, catchError } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { AuthService } from '../../core/auth/auth.service';
import {
  ParametroNormativo,
  PeriodoTributario,
  SirePropuesta,
  SirePropuestaItem,
  TipoRegistroSire,
  ValidacionPeriodo
} from '../../core/models';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader, Vacio } from '../../shared/bloques';
import { guardarDescarga } from '../../shared/descarga';
import { soles } from '../../shared/formato';
import { Icon } from '../../shared/icon';
import { Panel } from '../../shared/panel';

@Component({
  selector: 'app-sire',
  imports: [DatePipe, TitleCasePipe, PageHeader, Icon, Panel, Vacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sire.html',
  styleUrl: './sire.scss'
})
export class Sire {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly auth = inject(AuthService);

  protected readonly puedeEditarParametros = this.auth.puede('parametros.editar');
  protected readonly puedeReabrir = this.auth.puede('sire.reabrir');
  protected readonly soles = soles;

  protected readonly periodo = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly registro = signal<TipoRegistroSire>('RVIE');
  protected readonly soloDiferencias = signal(false);

  protected readonly cargando = signal(true);
  protected readonly procesando = signal(false);
  protected readonly validacion = signal<ValidacionPeriodo | null>(null);
  protected readonly estadoPeriodo = signal<PeriodoTributario | null>(null);
  protected readonly propuestas = signal<SirePropuesta[]>([]);
  protected readonly propuestaActual = signal<SirePropuesta | null>(null);
  protected readonly parametros = signal<ParametroNormativo[]>([]);

  protected readonly panelImportar = signal(false);
  protected readonly contenidoImportado = signal('');

  protected readonly panelConciliar = signal(false);
  protected readonly observacionConciliacion = signal('');

  protected readonly editandoParametroId = signal<number | null>(null);
  protected readonly valorParametroEdit = signal('');
  protected readonly vigenciaParametroEdit = signal('');

  protected readonly itemsVisibles = computed<SirePropuestaItem[]>(() => {
    const p = this.propuestaActual();
    if (!p) return [];
    return this.soloDiferencias()
      ? p.items.filter((i) => i.resultadoCruce !== 'COINCIDE')
      : p.items;
  });

  protected readonly propuestasRegistro = computed(() =>
    this.propuestas().filter((p) => p.registro === this.registro())
  );

  constructor() {
    this.cargar();
  }

  protected moverMes(delta: number): void {
    const p = this.periodo();
    this.periodo.set(new Date(p.getFullYear(), p.getMonth() + delta, 1));
    this.propuestaActual.set(null);
    this.cargar();
  }

  protected cambiarRegistro(reg: TipoRegistroSire): void {
    this.registro.set(reg);
    const ultima = this.propuestas().find((p) => p.registro === reg);
    if (ultima) {
      this.abrirPropuesta(ultima.id);
    } else {
      this.propuestaActual.set(null);
    }
  }

  protected cargar(): void {
    const p = this.periodo();
    const anio = p.getFullYear();
    const mes = p.getMonth() + 1;
    this.cargando.set(true);

    forkJoin({
      validacion: this.api.sire.validar(anio, mes).pipe(catchError(() => of(null))),
      estado: this.api.sire.periodo(anio, mes).pipe(catchError(() => of(null))),
      propuestas: this.api.sire.propuestas(anio, mes).pipe(catchError(() => of([] as SirePropuesta[]))),
      parametros: this.api.tributario.parametros().pipe(catchError(() => of([] as ParametroNormativo[])))
    }).subscribe(({ validacion, estado, propuestas, parametros }) => {
      this.validacion.set(validacion);
      this.estadoPeriodo.set(estado);
      this.propuestas.set(propuestas);
      this.parametros.set(parametros);
      this.cargando.set(false);

      const ultima = propuestas.find((x) => x.registro === this.registro());
      if (ultima) {
        this.abrirPropuesta(ultima.id);
      } else {
        this.propuestaActual.set(null);
      }
    });
  }

  protected generarPropuesta(): void {
    const p = this.periodo();
    this.procesando.set(true);
    this.api.sire.generar(p.getFullYear(), p.getMonth() + 1, this.registro()).subscribe({
      next: (resp) => {
        this.propuestaActual.set(resp);
        this.toast.exito(`Propuesta ${resp.registro} generada y comparada (${resp.cantidadDiferencias} diferencias).`);
        this.procesando.set(false);
        this.refrescarListaPropuestas();
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.procesando.set(false);
      }
    });
  }

  protected importarDesdeArchivo(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;
    const lector = new FileReader();
    lector.onload = () => {
      this.contenidoImportado.set(String(lector.result ?? ''));
      input.value = '';
    };
    lector.readAsText(archivo);
  }

  protected importarYComparar(): void {
    const contenido = this.contenidoImportado().trim();
    if (!contenido) {
      this.toast.error('Pega o selecciona el contenido de la propuesta SIRE.');
      return;
    }
    const p = this.periodo();
    this.procesando.set(true);
    this.api.sire.importar(p.getFullYear(), p.getMonth() + 1, this.registro(), contenido).subscribe({
      next: (resp) => {
        this.propuestaActual.set(resp);
        this.panelImportar.set(false);
        this.contenidoImportado.set('');
        this.toast.exito(`Propuesta importada: ${resp.cantidadPropuesta} comprobantes, ${resp.cantidadDiferencias} diferencias.`);
        this.procesando.set(false);
        this.refrescarListaPropuestas();
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.procesando.set(false);
      }
    });
  }

  protected abrirPropuesta(id: number): void {
    this.api.sire.propuesta(id).subscribe({
      next: (resp) => this.propuestaActual.set(resp),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected iniciarConciliacion(): void {
    const prop = this.propuestaActual();
    if (!prop) return;
    if (prop.cantidadDiferencias > 0) {
      this.observacionConciliacion.set('');
      this.panelConciliar.set(true);
      return;
    }
    this.ejecutarConciliacion(false, null);
  }

  protected confirmarConciliacionConDiferencias(): void {
    const obs = this.observacionConciliacion().trim();
    if (!obs) {
      this.toast.error('Indica el motivo por el cual concilias aceptando diferencias.');
      return;
    }
    this.ejecutarConciliacion(true, obs);
  }

  private ejecutarConciliacion(aceptarDiferencias: boolean, observacion: string | null): void {
    const prop = this.propuestaActual();
    if (!prop) return;
    this.procesando.set(true);
    this.api.sire.conciliar(prop.id, aceptarDiferencias, observacion).subscribe({
      next: (resp) => {
        this.propuestaActual.set(resp);
        this.panelConciliar.set(false);
        this.toast.exito(`${resp.registro} marcado como conciliado.`);
        this.procesando.set(false);
        this.cargar();
      },
      error: (e) => {
        this.toast.error(mensajeDeError(e));
        this.procesando.set(false);
      }
    });
  }

  protected descargarReemplazo(): void {
    const p = this.periodo();
    this.api.sire.reemplazoZip(p.getFullYear(), p.getMonth() + 1, this.registro()).subscribe({
      next: (r) => guardarDescarga(r, `sire-${this.registro().toLowerCase()}.zip`),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected descargarPle(libro: 'ventas' | 'compras' | 'kardex'): void {
    const p = this.periodo();
    const anio = p.getFullYear();
    const mes = p.getMonth() + 1;
    const llamada =
      libro === 'kardex'
        ? this.api.sunat.pleKardex(anio, mes)
        : libro === 'ventas'
          ? this.api.sunat.pleVentas(anio, mes)
          : this.api.sunat.pleCompras(anio, mes);
    llamada.subscribe({
      next: (r) => guardarDescarga(r, `ple-${libro}.txt`),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected async cerrarPeriodo(): Promise<void> {
    const ok = await this.confirm.preguntar({
      titulo: 'Cerrar periodo tributario',
      mensaje: 'Al cerrar el periodo se bloquearán nuevas exportaciones o reemplazos SIRE sobre este mes. ¿Continuar?',
      accion: 'Cerrar periodo'
    });
    if (!ok) return;
    const p = this.periodo();
    this.api.sire.cerrarPeriodo(p.getFullYear(), p.getMonth() + 1, 'Cierre mensual desde SIRE').subscribe({
      next: (resp) => {
        this.estadoPeriodo.set(resp);
        this.toast.exito('Periodo cerrado correctamente.');
        this.cargar();
      },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected async reabrirPeriodo(): Promise<void> {
    const ok = await this.confirm.preguntar({
      titulo: 'Reabrir periodo tributario',
      mensaje: 'Esta acción requiere permiso de administrador. ¿Reabrir el periodo seleccionado?',
      accion: 'Reabrir'
    });
    if (!ok) return;
    const p = this.periodo();
    this.api.sire.reabrirPeriodo(p.getFullYear(), p.getMonth() + 1).subscribe({
      next: (resp) => {
        this.estadoPeriodo.set(resp);
        this.toast.exito('Periodo reabierto.');
        this.cargar();
      },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected iniciarEdicionParametro(param: ParametroNormativo): void {
    this.editandoParametroId.set(param.id);
    this.valorParametroEdit.set(param.valor);
    this.vigenciaParametroEdit.set(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date()));
  }

  protected guardarParametro(param: ParametroNormativo): void {
    const valor = this.valorParametroEdit().trim();
    if (!valor) {
      this.toast.error('Ingresa un valor válido.');
      return;
    }
    this.api.tributario.crearParametro({ codigo: param.codigo, categoria: param.categoria, valor,
      tipoDato: param.tipoDato, descripcion: param.descripcion, vigenteDesde: this.vigenciaParametroEdit(),
      vigenteHasta: null, fuenteNormativa: param.fuenteNormativa }).subscribe({
      next: (actualizado) => {
        this.editandoParametroId.set(null);
        this.toast.exito(`Nueva versión de ${actualizado.codigo} registrada.`);
        this.cargar();
      },
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  private refrescarListaPropuestas(): void {
    const p = this.periodo();
    this.api.sire.propuestas(p.getFullYear(), p.getMonth() + 1).subscribe({
      next: (lista) => this.propuestas.set(lista)
    });
  }

  protected etiquetaResultado(r: SirePropuestaItem['resultadoCruce']): string {
    switch (r) {
      case 'COINCIDE': return 'Coincide';
      case 'DIFERENCIA_MONTO': return 'Diferencia de monto';
      case 'DIFERENCIA_ESTADO': return 'Diferencia de estado';
      case 'SOLO_PROPUESTA': return 'Solo en SUNAT';
      case 'SOLO_SISTEMA': return 'Solo en sistema';
    }
  }
}
