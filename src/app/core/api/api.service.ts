import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../config/constantes';
import {
  CeseRequest, Cliente, ClienteRequest, DocumentoConsultado, EstadoFacturacion, IntentoMarcacion, MiBoleta, MiPerfil, Sede, TipoComprobante, Compra, CompraRequest, ConfiguracionTributaria, Documento, DocumentoRequest, Derechohabiente, DerechohabienteRequest,
  Marcacion, MarcarRequest, Pago, PagoRequest, Planilla, Proveedor, ProveedorRequest, ResumenAsistencia, ResumenTributario, Simulacion,
  Trabajador, TrabajadorRequest, Usuario, UsuarioRequest, Venta, VentaRequest, Producto, ProductoRequest,
  MotivosNota, Nota, NotaRequest, Guia, GuiaRequest, CuentaPorCobrar, EstadoDeCuenta, MedioPago, ResumenCobranza,
  CompraParaIngreso, Kardex, MotivosInventario, MovimientoRequest, MovimientoStock, ProductoStock,
  Tarea, TareaRequest, EstadoTarea, TrabajadorAsignable, Ausencia, AusenciaRequest, Notificacion,
  RegistroBitacora, SolicitudClave, Despacho, Escaneo, ResumenVacaciones, MiRostro, RostroRegistrado, MarcacionPorVerificar, AlertaAbandono, VentasPorVendedor, VentasPorProducto, VentaPorDespachar, FilaResumenAsistencia,
  Sobretiempo, SobretiempoRequest, DescuentoProgramado, DescuentoRequest, AcuerdoVacacional, AcuerdoRequest, ResultadoBeneficio, Liquidacion,
  SedeDetalle, SedeRequest, Almacen, AlmacenRequest, Cotizacion, CotizacionRequest, EstadoCotizacion, OrdenCompra, OrdenCompraRequest,
  RecibirOrdenRequest, LineaExtracto, ResultadoImportacion, CandidatoConciliacion, MovimientoBancario, ResumenConciliacion,
  TipoConciliacion, AvanceVendedor, MetaRequest, FormaPago, CrearSolicitudArco, SeguimientoArco, SolicitudArco,
  ParametroNormativo, PeriodoTributario, SirePropuesta, TipoRegistroSire, ValidacionPeriodo, LotePago, CanalLotePago
} from '../models';
import type { RespuestaLogin } from '../auth/auth.service';

type Parametros = Record<string, string | number | boolean>;

/* Un único punto de acceso al backend, agrupado por recurso: api.ventas.listar(), api.pagos.pagar(id)... */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  readonly personal = {
    rmvVigente: () => this.get<{ rmv: number }>('/api/personal/parametros/rmv'),
    derechohabientes: (trabajadorId: number) => this.get<Derechohabiente[]>(`/api/personal/${trabajadorId}/derechohabientes`),
    agregarDerechohabiente: (trabajadorId: number, datos: DerechohabienteRequest) =>
      this.post<Derechohabiente>(`/api/personal/${trabajadorId}/derechohabientes`, datos),
    actualizarDerechohabiente: (trabajadorId: number, id: number, datos: DerechohabienteRequest) =>
      this.put<Derechohabiente>(`/api/personal/${trabajadorId}/derechohabientes/${id}`, datos),
    desactivarDerechohabiente: (trabajadorId: number, id: number) =>
      this.http.patch<Derechohabiente>(this.url(`/api/personal/${trabajadorId}/derechohabientes/${id}/desactivar`), null),
    listar: () => this.get<Trabajador[]>('/api/personal'),
    obtener: (id: number) => this.get<Trabajador>(`/api/personal/${id}`),
    registrar: (datos: TrabajadorRequest) => this.post<Trabajador>('/api/personal', datos),
    actualizar: (id: number, datos: TrabajadorRequest) => this.put<Trabajador>(`/api/personal/${id}`, datos),
    cesar: (id: number, datos: CeseRequest) => this.http.patch<Trabajador>(this.url(`/api/personal/${id}/cesar`), datos),
    reactivar: (id: number) => this.http.patch<Trabajador>(this.url(`/api/personal/${id}/reactivar`), null),
    eliminar: (id: number) => this.delete(`/api/personal/${id}`)
  };

  readonly asistencia = {
    listar: () => this.get<Marcacion[]>('/api/asistencia'),
    intentos: () => this.get<IntentoMarcacion[]>('/api/asistencia/intentos'),
    porTrabajador: (id: number) => this.get<Marcacion[]>(`/api/asistencia/trabajador/${id}`),
    // La imagen se pide como Blob: la petición lleva la sesión y el <img> no podría mandarla
    foto: (fotoId: number) => this.imagen(`/api/asistencia/fotos/${fotoId}`),
    marcar: (datos: MarcarRequest) => this.post<Marcacion>('/api/asistencia/marcar', datos),
    resumen: (anio: number, mes: number) => this.get<ResumenAsistencia>('/api/asistencia/resumen', { anio, mes })
  };

  readonly cuenta = {
    /* Público: el pedido le llega al administrador */
    olvideClave: (usuario: string) => this.post<{ mensaje: string }>('/api/auth/olvide-clave', { usuario }),
    /* Devuelve un token nuevo: las demás sesiones del usuario se cierran */
    cambiarClave: (claveActual: string, claveNueva: string) =>
      this.put<RespuestaLogin>('/api/auth/clave', { claveActual, claveNueva }),
    iniciarMfa: () => this.post<{ secreto: string; uri: string }>('/api/auth/mfa/iniciar', null),
    estadoMfa: () => this.get<{ habilitado: boolean }>('/api/auth/mfa/estado'),
    confirmarMfa: (codigo: string) => this.post<{ mensaje: string }>('/api/auth/mfa/confirmar', { codigo })
  };

 
readonly documentos = {
  listar: () => this.get<Documento[]>('/api/documentos'),

  porTrabajador: (id: number) =>
    this.get<Documento[]>(`/api/documentos/trabajador/${id}`),

  proximosAVencer: (dias = 30) =>
    this.get<Documento[]>('/api/documentos/proximos-a-vencer', { dias }),

  vencidos: () =>
    this.get<Documento[]>('/api/documentos/vencidos'),

  registrar: (datos: FormData) =>
    this.http.post<Documento>(
      this.url('/api/documentos'),
      datos
    ),

  // Obtener archivo para previsualizar
  previsualizar: (id: number) =>
    this.imagen(`/api/documentos/${id}/archivo`),

  // Obtener archivo para descargar
  descargar: (id: number) =>
    this.imagen(`/api/documentos/${id}/descargar`)
};


  readonly clientes = {
    listar: () => this.get<Cliente[]>('/api/clientes'),
    registrar: (datos: ClienteRequest) => this.post<Cliente>('/api/clientes', datos),
    actualizar: (id: number, datos: ClienteRequest) => this.put<Cliente>(`/api/clientes/${id}`, datos),
    eliminar: (id: number) => this.delete(`/api/clientes/${id}`)
  };

  readonly notas = {
    listar: (ventaId?: number) => this.get<Nota[]>('/api/notas', ventaId ? { ventaId } : undefined),
    obtener: (id: number) => this.get<Nota>(`/api/notas/${id}`),
    motivos: () => this.get<MotivosNota>('/api/notas/motivos'),
    emitir: (datos: NotaRequest) => this.post<Nota>('/api/notas', datos),
    consultarSunat: (id: number) => this.get<Nota>(`/api/notas/${id}/sunat`),
    reenviarSunat: (id: number) => this.post<Nota>(`/api/notas/${id}/sunat/reenviar`, null)
  };

  readonly cobranzas = {
    listar: (todas = false) => this.get<CuentaPorCobrar[]>('/api/cobranzas', { todas }),
    resumen: () => this.get<ResumenCobranza>('/api/cobranzas/resumen'),
    estadoDeCuenta: (ventaId: number) => this.get<EstadoDeCuenta>(`/api/cobranzas/venta/${ventaId}`),
    registrar: (datos: { ventaId: number; monto: number; fecha?: string; medio: MedioPago; referencia?: string | null }) =>
      this.post<EstadoDeCuenta>('/api/cobranzas', datos)
  };

  readonly inventario = {
    listar: () => this.get<ProductoStock[]>('/api/inventario'),
    kardex: (productoId: number) => this.get<Kardex>(`/api/inventario/${productoId}/kardex`),
    movimientosAlmacen: (almacenId: number, limite = 50) =>
      this.get<MovimientoStock[]>(`/api/inventario/almacenes/${almacenId}/movimientos?limite=${limite}`),
    motivos: () => this.get<MotivosInventario>('/api/inventario/motivos'),
    compras: () => this.get<CompraParaIngreso[]>('/api/inventario/compras'),
    registrar: (datos: MovimientoRequest) => this.post<MovimientoStock[]>('/api/inventario/movimientos', datos)
  };

  readonly guias = {
    listar: (ventaId?: number) => this.get<Guia[]>('/api/guias', ventaId ? { ventaId } : undefined),
    obtener: (id: number) => this.get<Guia>(`/api/guias/${id}`),
    motivos: () => this.get<Record<string, string>>('/api/guias/motivos'),
    emitir: (datos: GuiaRequest) => this.post<Guia>('/api/guias', datos),
    reenviarSunat: (id: number) => this.post<Guia>(`/api/guias/${id}/sunat/reenviar`, null)
  };

  readonly productos = {
    listar: () => this.get<Producto[]>('/api/productos'),
    unidades: () => this.get<Record<string, string>>('/api/productos/unidades'),
    crear: (datos: ProductoRequest) => this.post<Producto>('/api/productos', datos),
    actualizar: (id: number, datos: ProductoRequest) => this.put<Producto>(`/api/productos/${id}`, datos),
    cambiarEstado: (id: number, activo: boolean) =>
      this.http.patch<Producto>(this.url(`/api/productos/${id}/estado`), null, { params: { activo } })
  };

  readonly ventas = {
    bajasPendientes: () => this.get<Venta[]>('/api/ventas/bajas-pendientes'),
    listar: () => this.get<Venta[]>('/api/ventas'),
    /* Con el detalle (líneas y cuotas) */
    obtener: (id: number) => this.get<Venta>(`/api/ventas/${id}`),
    /* La Idempotency-Key evita duplicar la venta si el navegador reintenta tras un timeout */
    registrar: (datos: VentaRequest, claveIdempotencia?: string) =>
      this.http.post<Venta>(this.url('/api/ventas'), datos,
        claveIdempotencia ? { headers: { 'Idempotency-Key': claveIdempotencia } } : undefined),
    anular: (id: number) => this.http.patch<Venta>(this.url(`/api/ventas/${id}/anular`), null),
    reintentarBaja: (id: number) => this.post<Venta>(`/api/ventas/${id}/reintentar-baja`, null),
    consultarSunat: (id: number) => this.get<Venta>(`/api/ventas/${id}/sunat`),
    reenviarSunat: (id: number) => this.post<Venta>(`/api/ventas/${id}/sunat/reenviar`, null),
    siguienteNumero: (tipo: TipoComprobante) => this.get<{ numero: string }>('/api/ventas/siguiente-numero', { tipo })
  };

  readonly consultas = {
    documento: (numero: string) => this.get<DocumentoConsultado>(`/api/consultas/documento/${numero}`)
  };

  readonly facturacion = {
    estado: () => this.get<EstadoFacturacion>('/api/facturacion/estado')
  };

  readonly proveedores = {
    listar: () => this.get<Proveedor[]>('/api/proveedores'),
    registrar: (datos: ProveedorRequest) => this.post<Proveedor>('/api/proveedores', datos),
    actualizar: (id: number, datos: ProveedorRequest) => this.put<Proveedor>(`/api/proveedores/${id}`, datos),
    eliminar: (id: number) => this.delete(`/api/proveedores/${id}`)
  };

  readonly compras = {
    listar: () => this.get<Compra[]>('/api/compras'),
    registrar: (datos: CompraRequest, clave?: string) => this.http.post<Compra>(this.url('/api/compras'), datos, clave ? { headers: { 'Idempotency-Key': clave } } : undefined),
    actualizar: (id: number, datos: CompraRequest) => this.put<Compra>(`/api/compras/${id}`, datos),
    anular: (id: number, motivo: string) => this.http.patch<Compra>(this.url(`/api/compras/${id}/anular`), { motivo })
  };

  readonly pagos = {
    listar: () => this.get<Pago[]>('/api/pagos'),
    porTrabajador: (id: number) => this.get<Pago[]>(`/api/pagos/trabajador/${id}`),
    registrar: (datos: PagoRequest, clave?: string) => this.http.post<Pago>(this.url('/api/pagos'), datos, clave ? { headers: { 'Idempotency-Key': clave } } : undefined),
    aprobar: (id: number) => this.put<Pago>(`/api/pagos/${id}/aprobar`, null),
    pagar: (id: number) => this.put<Pago>(`/api/pagos/${id}/pagar`, null),
    lotes: () => this.get<LotePago[]>('/api/pagos/lotes'),
    generarLote: (datos: { canal: CanalLotePago; bancoOrigen: string; cuentaCargo: string; fechaProceso: string; pagoIds: number[] }) =>
      this.post<LotePago>('/api/pagos/lotes', datos),
    obtenerLote: (id: number) => this.get<LotePago>(`/api/pagos/lotes/${id}`)
  };

  readonly portal = {
    perfil: () => this.get<MiPerfil>('/api/mi/perfil'),
    /* foto: JPEG en Base64 tomado con la cámara, con la ubicación impresa */
    marcar: (datos: { latitud: number; longitud: number; precision: number; foto: string; descriptor?: number[] | null }) =>
      this.post<Marcacion>('/api/mi/asistencia', datos),
    miFoto: (marcacionId: number) => this.imagen(`/api/mi/asistencia/${marcacionId}/foto`),
    misMarcaciones: () => this.get<Marcacion[]>('/api/mi/asistencia'),
    misBoletas: () => this.get<MiBoleta[]>('/api/mi/boletas'),
    confirmarRecepcionBoleta: (anio: number, mes: number) =>
      this.http.patch<MiBoleta>(this.url(`/api/mi/boletas/${anio}/${mes}/recibida`), null),
    miResumen: (anio: number, mes: number) => this.get<FilaResumenAsistencia>('/api/mi/asistencia/resumen', { anio, mes }),
    misTareas: () => this.get<Tarea[]>('/api/mi/tareas'),
    avanzarTarea: (id: number, estado: EstadoTarea, comentario: string | null) =>
      this.http.patch<Tarea>(this.url(`/api/mi/tareas/${id}/estado`), { estado, comentario }),
    misAusencias: () => this.get<Ausencia[]>('/api/mi/ausencias'),
    solicitarAusencia: (datos: AusenciaRequest) => this.post<Ausencia>('/api/mi/ausencias', datos),
    retirarAusencia: (id: number) => this.http.patch<Ausencia>(this.url(`/api/mi/ausencias/${id}/retirar`), null),
    misVacaciones: () => this.get<ResumenVacaciones>('/api/mi/vacaciones'),
    miDocumento: (ausenciaId: number) => this.imagen(`/api/mi/ausencias/${ausenciaId}/documento`),
    /* 204 (null) si todavía no registró su rostro */
    miRostro: () => this.http.get<MiRostro | null>(this.url('/api/mi/rostro')),
    registrarRostro: (foto: string, descriptor: number[], consentimiento: boolean) =>
      this.post<MiRostro>('/api/mi/rostro', { foto, descriptor, consentimiento })
  };

  readonly tareas = {
    listar: () => this.get<Tarea[]>('/api/tareas'),
    asignables: () => this.get<TrabajadorAsignable[]>('/api/tareas/asignables'),
    crear: (datos: TareaRequest) => this.post<Tarea>('/api/tareas', datos),
    actualizar: (id: number, datos: TareaRequest) => this.put<Tarea>(`/api/tareas/${id}`, datos),
    cancelar: (id: number) => this.http.patch<Tarea>(this.url(`/api/tareas/${id}/cancelar`), null)
  };

  readonly ausencias = {
    listar: () => this.get<Ausencia[]>('/api/ausencias'),
    registrar: (datos: AusenciaRequest) => this.post<Ausencia>('/api/ausencias', datos),
    resolver: (id: number, aprobar: boolean, comentario: string | null) =>
      this.http.patch<Ausencia>(this.url(`/api/ausencias/${id}/resolver`), { aprobar, comentario }),
    anular: (id: number) => this.http.patch<Ausencia>(this.url(`/api/ausencias/${id}/anular`), null),
    rolVacacional: () => this.get<ResumenVacaciones[]>('/api/ausencias/vacaciones'),
    vacacionesDe: (trabajadorId: number) => this.get<ResumenVacaciones>(`/api/ausencias/vacaciones/${trabajadorId}`),
    documento: (ausenciaId: number) => this.imagen(`/api/ausencias/${ausenciaId}/documento`)
  };

  readonly verificacion = {
    rostros: () => this.get<RostroRegistrado[]>('/api/rostros'),
    fotoRostro: (trabajadorId: number) => this.imagen(`/api/rostros/${trabajadorId}/foto`),
    resolverRostro: (trabajadorId: number, aprobar: boolean, motivo: string | null) =>
      this.http.patch<void>(this.url(`/api/rostros/${trabajadorId}/resolver`), { aprobar, motivo }),
    porVerificar: () => this.get<MarcacionPorVerificar[]>('/api/asistencia/por-verificar'),
    abandono: () => this.get<AlertaAbandono[]>('/api/asistencia/abandono'),
    resolverMarcacion: (id: number, aprobar: boolean) =>
      this.http.patch<void>(this.url(`/api/asistencia/marcaciones/${id}/verificar`), { aprobar, motivo: null })
  };

  readonly despachos = {
    pendientes: () => this.get<Despacho[]>('/api/despachos'),
    obtener: (ventaId: number) => this.get<Despacho>(`/api/despachos/${ventaId}`),
    escanear: (ventaId: number, codigo: string) => this.post<Escaneo>(`/api/despachos/${ventaId}/escaneos`, { codigo }),
    fijar: (ventaId: number, orden: number, cantidad: number) => this.put<Despacho>(`/api/despachos/${ventaId}/lineas/${orden}`, { cantidad }),
    listo: (ventaId: number, observacion: string | null) => this.post<Despacho>(`/api/despachos/${ventaId}/listo`, { observacion }),
    reabrir: (ventaId: number) => this.post<Despacho>(`/api/despachos/${ventaId}/reabrir`, null)
  };

  readonly notificaciones = {
    listar: () => this.get<Notificacion[]>('/api/notificaciones')
  };

  readonly bitacora = {
    buscar: (desde: string, hasta: string, usuario: string, limite = 500) =>
      this.get<RegistroBitacora[]>('/api/bitacora', usuario ? { desde, hasta, usuario, limite } : { desde, hasta, limite })
  };

  readonly privacidad = {
    solicitarArco: (datos: CrearSolicitudArco) => this.post<SeguimientoArco>('/api/privacidad/arco', datos),
    seguimientoArco: (codigo: string) => this.get<SeguimientoArco>(`/api/privacidad/arco/seguimiento/${encodeURIComponent(codigo)}`),
    solicitudesArco: () => this.get<SolicitudArco[]>('/api/privacidad/arco'),
    tramitarArco: (id: number, estado: 'EN_EVALUACION' | 'ATENDIDA' | 'DENEGADA', respuesta: string) =>
      this.http.patch<SolicitudArco>(this.url(`/api/privacidad/arco/${id}`), { estado, respuesta })
  };

  readonly reportesVentas = {
    porVendedor: (desde: string, hasta: string) => this.get<VentasPorVendedor[]>('/api/ventas/reportes/por-vendedor', { desde, hasta }),
    porProducto: (desde: string, hasta: string) => this.get<VentasPorProducto[]>('/api/ventas/reportes/por-producto', { desde, hasta }),
    porDespachar: () => this.get<VentaPorDespachar[]>('/api/ventas/por-despachar')
  };

  readonly sede = {
    obtener: () => this.http.get<Sede | null>(this.url('/api/sede')),
    guardar: (datos: Omit<Sede, 'id'>) => this.put<Sede>('/api/sede', datos)
  };

  readonly planillas = {
    listar: () => this.get<Planilla[]>('/api/planillas'),
    obtener: (id: number) => this.get<Planilla>(`/api/planillas/${id}`),
    generar: (anio: number, mes: number, descontarAsistencia = true) =>
      this.post<Planilla>('/api/planillas/generar', { anio, mes, descontarAsistencia }),
    aprobar: (id: number, fechaPago: string) =>
      this.http.patch<Planilla>(this.url(`/api/planillas/${id}/aprobar`), { fechaPago }),
    eliminar: (id: number) => this.delete(`/api/planillas/${id}`)
  };

  readonly sedes = {
    listar: () => this.get<SedeDetalle[]>('/api/sedes'),
    crear: (datos: SedeRequest) => this.post<SedeDetalle>('/api/sedes', datos),
    actualizar: (id: number, datos: SedeRequest) => this.put<SedeDetalle>(`/api/sedes/${id}`, datos),
    cambiarEstado: (id: number, activa: boolean) =>
      this.http.patch<SedeDetalle>(this.url(`/api/sedes/${id}/estado`), null, { params: { activa } })
  };

  readonly almacenes = {
    listar: () => this.get<Almacen[]>('/api/almacenes'),
    crear: (datos: AlmacenRequest) => this.post<Almacen>('/api/almacenes', datos),
    actualizar: (id: number, datos: AlmacenRequest) => this.put<Almacen>(`/api/almacenes/${id}`, datos),
    cambiarEstado: (id: number, activo: boolean) =>
      this.http.patch<Almacen>(this.url(`/api/almacenes/${id}/estado`), null, { params: { activo } })
  };

  readonly cotizaciones = {
    listar: () => this.get<Cotizacion[]>('/api/cotizaciones'),
    obtener: (id: number) => this.get<Cotizacion>(`/api/cotizaciones/${id}`),
    crear: (datos: CotizacionRequest) => this.post<Cotizacion>('/api/cotizaciones', datos),
    actualizar: (id: number, datos: CotizacionRequest) => this.put<Cotizacion>(`/api/cotizaciones/${id}`, datos),
    cambiarEstado: (id: number, estado: EstadoCotizacion) =>
      this.http.patch<Cotizacion>(this.url(`/api/cotizaciones/${id}/estado`), null, { params: { estado } }),
    convertir: (id: number, formaPago: FormaPago, almacenId: number | null, cuotas: { fechaVencimiento: string; monto: number }[] | null) =>
      this.post<Venta>(`/api/cotizaciones/${id}/convertir`, { formaPago, almacenId, cuotas })
  };

  readonly ordenesCompra = {
    listar: () => this.get<OrdenCompra[]>('/api/ordenes-compra'),
    obtener: (id: number) => this.get<OrdenCompra>(`/api/ordenes-compra/${id}`),
    crear: (datos: OrdenCompraRequest) => this.post<OrdenCompra>('/api/ordenes-compra', datos),
    actualizar: (id: number, datos: OrdenCompraRequest) => this.put<OrdenCompra>(`/api/ordenes-compra/${id}`, datos),
    aprobar: (id: number) => this.http.patch<OrdenCompra>(this.url(`/api/ordenes-compra/${id}/aprobar`), null),
    anular: (id: number) => this.http.patch<OrdenCompra>(this.url(`/api/ordenes-compra/${id}/anular`), null),
    recibir: (id: number, datos: RecibirOrdenRequest) => this.post<OrdenCompra>(`/api/ordenes-compra/${id}/recibir`, datos)
  };

  readonly conciliacion = {
    listar: (desde: string, hasta: string) => this.get<MovimientoBancario[]>('/api/conciliacion', { desde, hasta }),
    resumen: (desde: string, hasta: string) => this.get<ResumenConciliacion>('/api/conciliacion/resumen', { desde, hasta }),
    importar: (lineas: LineaExtracto[]) => this.post<ResultadoImportacion>('/api/conciliacion/importar', { lineas }),
    automatico: () => this.post<number>('/api/conciliacion/automatico', null),
    candidatos: (id: number) => this.get<CandidatoConciliacion[]>(`/api/conciliacion/${id}/candidatos`),
    conciliar: (id: number, tipo: TipoConciliacion, objetoId: number | null, nota: string | null) =>
      this.post<MovimientoBancario>(`/api/conciliacion/${id}/conciliar`, { tipo, objetoId, nota }),
    deshacer: (id: number) => this.post<void>(`/api/conciliacion/${id}/deshacer`, null),
    eliminar: (id: number) => this.delete(`/api/conciliacion/${id}`)
  };

  readonly metas = {
    avance: (anio: number, mes: number) => this.get<AvanceVendedor[]>('/api/metas', { anio, mes }),
    guardar: (usuario: string, anio: number, mes: number, datos: MetaRequest) =>
      this.http.put<AvanceVendedor>(this.url(`/api/metas/${usuario}`), datos, { params: { anio, mes } }),
    programarPago: (usuario: string, anio: number, mes: number, fechaPago: string) =>
      this.http.post<AvanceVendedor>(this.url(`/api/metas/${usuario}/pago`), { fechaPago }, { params: { anio, mes } }),
    mias: () => this.get<AvanceVendedor[]>('/api/mi/metas')
  };

  /* Archivos para SUNAT: PLE (TXT) y PLAME (ZIP) */
  readonly sunat = {
    pleVentas: (anio: number, mes: number) => this.archivo('/api/tributario/ple/ventas', { anio, mes }),
    pleCompras: (anio: number, mes: number) => this.archivo('/api/tributario/ple/compras', { anio, mes }),
    pleKardex: (anio: number, mes: number) => this.archivo('/api/tributario/ple/kardex', { anio, mes }),
    plame: (planillaId: number) => this.archivo(`/api/planillas/${planillaId}/plame`)
  };

  readonly sire = {
    validar: (anio: number, mes: number) => this.get<ValidacionPeriodo>('/api/tributario/sire/validar', { anio, mes }),
    periodos: () => this.get<PeriodoTributario[]>('/api/tributario/sire/periodos'),
    periodo: (anio: number, mes: number) => this.get<PeriodoTributario>(`/api/tributario/sire/periodos/${anio}/${mes}`),
    cerrarPeriodo: (anio: number, mes: number, observacion?: string | null) =>
      this.post<PeriodoTributario>(`/api/tributario/sire/periodos/${anio}/${mes}/cerrar`, observacion ? { observacion } : {}),
    reabrirPeriodo: (anio: number, mes: number) =>
      this.post<PeriodoTributario>(`/api/tributario/sire/periodos/${anio}/${mes}/reabrir`, null),
    propuestas: (anio?: number, mes?: number) =>
      this.get<SirePropuesta[]>('/api/tributario/sire/propuestas', anio && mes ? { anio, mes } : undefined),
    propuesta: (id: number) => this.get<SirePropuesta>(`/api/tributario/sire/propuestas/${id}`),
    generar: (anio: number, mes: number, registro: TipoRegistroSire) =>
      this.post<SirePropuesta>('/api/tributario/sire/propuestas/generar', { anio, mes, registro }),
    importar: (anio: number, mes: number, registro: TipoRegistroSire, contenido: string) =>
      this.post<SirePropuesta>('/api/tributario/sire/propuestas/importar', { anio, mes, registro, contenido }),
    conciliar: (id: number, aceptarDiferencias = false, observacion: string | null = null) =>
      this.post<SirePropuesta>(`/api/tributario/sire/propuestas/${id}/conciliar`, { aceptarDiferencias, observacion }),
    reemplazoZip: (anio: number, mes: number, registro: TipoRegistroSire) =>
      this.archivo('/api/tributario/sire/reemplazo', { anio, mes, registro })
  };

  /* Gestión laboral: todo se refleja en la planilla del mes */
  readonly nomina = {
    sobretiempos: (anio: number, mes: number) => this.get<Sobretiempo[]>('/api/sobretiempos', { anio, mes }),
    registrarSobretiempo: (datos: SobretiempoRequest) => this.post<Sobretiempo>('/api/sobretiempos', datos),
    eliminarSobretiempo: (id: number) => this.delete(`/api/sobretiempos/${id}`),
    descuentos: () => this.get<DescuentoProgramado[]>('/api/descuentos-programados'),
    registrarDescuento: (datos: DescuentoRequest) => this.post<DescuentoProgramado>('/api/descuentos-programados', datos),
    finalizarDescuento: (id: number) =>
      this.http.patch<DescuentoProgramado>(this.url(`/api/descuentos-programados/${id}/finalizar`), null),
    acuerdos: () => this.get<AcuerdoVacacional[]>('/api/acuerdos-vacacionales'),
    registrarAcuerdo: (datos: AcuerdoRequest) => this.post<AcuerdoVacacional>('/api/acuerdos-vacacionales', datos),
    anularAcuerdo: (id: number) => this.http.patch<AcuerdoVacacional>(this.url(`/api/acuerdos-vacacionales/${id}/anular`), null)
  };

  /* Gratificaciones, CTS y liquidación al cese */
  readonly beneficios = {
    gratificacion: (anio: number, mes: number) => this.get<ResultadoBeneficio>('/api/beneficios/gratificacion', { anio, mes }),
    pagarGratificacion: (anio: number, mes: number, fechaPago: string) =>
      this.http.post<ResultadoBeneficio>(this.url('/api/beneficios/gratificacion/pagar'), { fechaPago }, { params: { anio, mes } }),
    cts: (anio: number, mes: number) => this.get<ResultadoBeneficio>('/api/beneficios/cts', { anio, mes }),
    pagarCts: (anio: number, mes: number, fechaPago: string) =>
      this.http.post<ResultadoBeneficio>(this.url('/api/beneficios/cts/pagar'), { fechaPago }, { params: { anio, mes } }),
    liquidacion: (trabajadorId: number, fechaCese?: string) =>
      this.get<Liquidacion>(`/api/beneficios/liquidacion/${trabajadorId}`, fechaCese ? { fechaCese } : undefined),
    pagarLiquidacion: (trabajadorId: number, fechaPago: string) =>
      this.post<Liquidacion>(`/api/beneficios/liquidacion/${trabajadorId}/pagar`, { fechaPago })
  };

  readonly tributario = {
    resumenMensual: (anio: number, mes: number) =>
      this.get<ResumenTributario>('/api/tributario/resumen-mensual', { anio, mes }),
    calcular: (monto: number, incluyeIgv: boolean) =>
      this.get<Simulacion>('/api/tributario/calcular', { monto, incluyeIgv }),
    configuracion: () => this.get<ConfiguracionTributaria[]>('/api/tributario/configuracion'),
    actualizarTasa: (codigo: string, tasa: number) =>
      this.put<ConfiguracionTributaria>(`/api/tributario/configuracion/${codigo}`, { tasa }),
    parametros: () => this.get<ParametroNormativo[]>('/api/tributario/parametros'),
    crearParametro: (datos: Omit<ParametroNormativo, 'id' | 'activo' | 'actualizadoPor' | 'actualizadoEn'>) =>
      this.post<ParametroNormativo>('/api/tributario/parametros', datos),
  };

  readonly usuarios = {
    listar: () => this.get<Usuario[]>('/api/usuarios'),
    crear: (datos: UsuarioRequest) => this.post<Usuario>('/api/usuarios', datos),
    vincularTrabajador: (id: number, trabajadorId: number | null) =>
      this.http.patch<Usuario>(this.url(`/api/usuarios/${id}/trabajador`), { trabajadorId }),
    restablecerClave: (id: number, claveNueva: string) => this.put<Usuario>(`/api/usuarios/${id}/clave`, { claveNueva }),
    solicitudesClave: () => this.get<SolicitudClave[]>('/api/usuarios/solicitudes-clave'),
    cambiarEstado: (id: number, activo: boolean) =>
      this.http.patch<Usuario>(this.url(`/api/usuarios/${id}/estado`), null, { params: { activo } })
  };

  private url(ruta: string): string {
    return `${API_URL}${ruta}`;
  }

  private get<T>(ruta: string, params?: Parametros): Observable<T> {
    return this.http.get<T>(this.url(ruta), { params: params ? new HttpParams({ fromObject: params }) : undefined });
  }

  private post<T>(ruta: string, cuerpo: unknown): Observable<T> {
    return this.http.post<T>(this.url(ruta), cuerpo);
  }

  private put<T>(ruta: string, cuerpo: unknown): Observable<T> {
    return this.http.put<T>(this.url(ruta), cuerpo);
  }

  /* Descarga con el nombre que manda el backend (Content-Disposition) */
  private archivo(ruta: string, params?: Parametros): Observable<HttpResponse<Blob>> {
    return this.http.get(this.url(ruta), {
      params: params ? new HttpParams({ fromObject: params }) : undefined, responseType: 'blob', observe: 'response'
    });
  }

  private imagen(ruta: string): Observable<Blob> {
    return this.http.get(this.url(ruta), { responseType: 'blob' });
  }

  private delete(ruta: string): Observable<void> {
    return this.http.delete<void>(this.url(ruta));
  }
}
