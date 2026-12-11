/* Contratos del API: reflejan los DTO y entidades del backend (desarrolloWeb.backend.dto / entity) */

export type Rol = 'ADMIN' | 'RRHH' | 'CONTABILIDAD' | 'ADMINISTRACION' | 'TRABAJADOR' | 'VENDEDOR' | 'ALMACEN';

/* Roles del personal: siempre ligados a una ficha de trabajador */
export const ROLES_PERSONAL: Rol[] = ['TRABAJADOR', 'VENDEDOR', 'ALMACEN'];
export type TipoDocumento = 'DNI' | 'RUC';
export type TipoComprobante = 'FACTURA' | 'BOLETA';
export type EstadoVenta = 'EMITIDA' | 'ANULADA';
export type TipoMarcacion = 'ENTRADA' | 'SALIDA';
export type TipoBeneficiario = 'TRABAJADOR' | 'PROVEEDOR';
export type EstadoPago = 'PENDIENTE' | 'PENDIENTE_APROBACION' | 'PENDIENTE_EJECUCION' | 'PAGADO';

export type TipoDerechoArco = 'ACCESO' | 'RECTIFICACION' | 'CANCELACION' | 'OPOSICION';
export type EstadoSolicitudArco = 'RECIBIDA' | 'EN_EVALUACION' | 'ATENDIDA' | 'DENEGADA';
export interface CrearSolicitudArco {
  tipoDerecho: TipoDerechoArco; titularTipo: string; titularDocumento: string; titularNombre: string;
  correoContacto: string | null; detalleSolicitud: string;
}
export interface SeguimientoArco {
  codigoSeguimiento: string; tipoDerecho: TipoDerechoArco; estado: EstadoSolicitudArco;
  fechaSolicitud: string; fechaLimiteRespuesta: string; respuesta: string | null;
}
export interface SolicitudArco extends SeguimientoArco {
  id: number; titularTipo: string; titularDocumento: string; titularNombre: string;
  correoContacto: string | null; detalleSolicitud: string; atendidaPor: string | null; atendidaEn: string | null;
}

export interface Sesion {
  usuario: string;
  rol: Rol;
  token: string;
  /* Fecha ISO en que vence el JWT */
  expiraEn: string;
  trabajadorId: number | null;
  refreshToken?: string | null;
}

export type EstadoTrabajador = 'ACTIVO' | 'CESADO';
export type SistemaPension = 'ONP' | 'AFP';

export interface Trabajador {
  id: number;
  nombres: string;
  documentoIdentidad: string;
  cargo: string | null;
  area: string | null;
  estado: EstadoTrabajador | null;
  fechaNacimiento: string | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  fechaIngreso: string | null;
  sueldo: number | null;
  sistemaPension: SistemaPension | null;
  afp: string | null;
  banco: string | null;
  numeroCuenta: string | null;
  fechaCese: string | null;
  motivoCese: string | null;
  /* Turno propio (HH:mm:ss); null = horario de la sede */
  horaEntrada: string | null;
  horaSalida: string | null;
  sedeId: number | null;
  /* Jornada semanal (5 o 6 días): récord vacacional de 210 o 260 días */
  diasPorSemana: number;
  tipoDocumento: 'DNI' | 'CE' | 'PASAPORTE' | null;
  nacionalidad: string | null;
  regimenLaboral: 'GENERAL' | 'MICROEMPRESA' | 'PEQUENA_EMPRESA' | null;
  tipoContrato: string | null;
  finContrato: string | null;
  categoriaOcupacional: 'EMPLEADO' | 'OBRERO' | 'EJECUTIVO' | null;
  cuspp: string | null;
  tipoComisionAfp: 'FLUJO' | 'MIXTA' | 'SALDO' | null;
  eps: boolean;
  sctr: boolean;
  modalidad: 'PRESENCIAL' | 'REMOTO' | 'HIBRIDO' | null;
  discapacidad: boolean;
  tipoCuenta: 'AHORROS' | 'CORRIENTE' | 'CCI' | 'BILLETERA' | null;
}

export interface TrabajadorRequest {
  nombres: string;
  documentoIdentidad: string;
  cargo: string;
  area: string;
  fechaIngreso: string;
  sueldo: number;
  fechaNacimiento: string | null;
  telefono: string;
  correo: string;
  direccion: string;
  sistemaPension: string;
  afp: string;
  banco: string;
  numeroCuenta: string;
  horaEntrada: string | null;
  horaSalida: string | null;
  diasPorSemana: number;
  tipoDocumento: 'DNI' | 'CE' | 'PASAPORTE';
  nacionalidad: string;
  regimenLaboral: 'GENERAL' | 'MICROEMPRESA' | 'PEQUENA_EMPRESA';
  tipoContrato: string;
  finContrato: string | null;
  categoriaOcupacional: 'EMPLEADO' | 'OBRERO' | 'EJECUTIVO';
  cuspp: string;
  tipoComisionAfp: 'FLUJO' | 'MIXTA' | 'SALDO';
  eps: boolean;
  sctr: boolean;
  modalidad: 'PRESENCIAL' | 'REMOTO' | 'HIBRIDO';
  discapacidad: boolean;
  tipoCuenta: 'AHORROS' | 'CORRIENTE' | 'CCI' | 'BILLETERA';
}

export interface CeseRequest {
  fechaCese: string;
  motivo: string;
}

export type ParentescoDerechohabiente = 'HIJO' | 'CONYUGE' | 'CONVIVIENTE' | 'OTRO';
export interface Derechohabiente {
  id: number;
  trabajadorId: number;
  nombres: string;
  tipoDocumento: 'DNI' | 'CE' | 'PASAPORTE';
  documento: string;
  parentesco: ParentescoDerechohabiente;
  fechaNacimiento: string | null;
  estudiante: boolean;
  generaAsignacion: boolean;
  vigente: boolean;
  creadoEn: string;
}
export interface DerechohabienteRequest {
  nombres: string;
  tipoDocumento: 'DNI' | 'CE' | 'PASAPORTE';
  documento: string;
  parentesco: ParentescoDerechohabiente;
  fechaNacimiento: string | null;
  estudiante: boolean;
  generaAsignacion: boolean;
}

export interface Marcacion {
  id: number;
  trabajadorId: number;
  tipo: TipoMarcacion;
  fechaHora: string;
  origen: 'RRHH' | 'PORTAL';
  latitud: number | null;
  longitud: number | null;
  precisionMetros: number | null;
  distanciaMetros: number | null;
  /* Foto tomada al marcar desde el celular; las registradas por RRHH no tienen */
  fotoId: number | null;
  /* VERIFICADA: el rostro coincide · PENDIENTE: RRHH debe revisarla (no cuenta aún) · RECHAZADA */
  verificacion: 'VERIFICADA' | 'PENDIENTE' | 'RECHAZADA';
  verificacionMotivo: string | null;
  distanciaFacial: number | null;
}

export interface IntentoMarcacion {
  id: number;
  trabajadorId: number;
  nombres: string;
  fechaHora: string;
  tipo: TipoMarcacion;
  distanciaMetros: number;
  precisionMetros: number;
  latitud: number;
  longitud: number;
  motivo: string;
  fotoId: number | null;
}

export interface Sede {
  id: number;
  nombre: string;
  direccion: string | null;
  latitud: number;
  longitud: number;
  radioMetros: number;
  precisionMaxima: number;
  /* Horario (HH:mm:ss): con él se calculan tardanzas y faltas */
  horaEntrada: string;
  horaSalida: string;
  toleranciaMinutos: number;
}

export interface MiPerfil {
  usuario: string;
  rol: Rol;
  trabajador: Trabajador;
  sede: Sede | null;
  siguienteMarcacion: TipoMarcacion;
  marcacionesHoy: Marcacion[];
}

export interface MiBoleta {
  anio: number;
  mes: number;
  fechaPago: string | null;
  recibidaEn: string | null;
  recibidaPor: string | null;
  detalle: PlanillaDetalle;
}

export interface MarcarRequest {
  documentoIdentidad: string;
  tipo: TipoMarcacion;
}

export interface Documento {
  id: number;
  trabajadorId: number;
  tipo: string;
  fechaVencimiento: string;
  nombreArchivo: string | null;
  rutaArchivo: string | null;
  tipoArchivo: string | null;
}

export interface DocumentoRequest {
  documentoIdentidad: string;
  tipo: string;
  fechaVencimiento: string;
}

export interface Proveedor {
  id: number;
  version: number;
  ruc: string;
  razonSocial: string;
  direccion: string | null;
}

export interface ProveedorRequest {
  version?: number;
  ruc: string;
  razonSocial: string;
  direccion: string | null;
}

/* Respuesta de /api/consultas/documento: RENIEC para DNI, SUNAT para RUC (dirección, estado y condición solo con RUC) */
export interface DocumentoConsultado {
  documento: string;
  tipo: TipoDocumento;
  nombre: string;
  direccion: string | null;
  estado: string | null;
  condicion: string | null;
}

export interface Cliente {
  id: number;
  version: number;
  documento: string;
  nombre: string;
  tipoDocumento: TipoDocumento;
}

export interface ClienteRequest {
  version?: number;
  documento: string;
  nombre: string;
}

export interface Compra {
  id: number;
  version: number;
  proveedorId: number;
  rucProveedor: string;
  razonSocialProveedor: string;
  numeroComprobante: string;
  fecha: string;
  montoSinIgv: number;
  igv: number;
  montoTotal: number;
  tasaAplicada: number;
  anulada: boolean;
  anuladaEn: string | null;
  motivoAnulacion: string | null;
}

export interface CompraRequest {
  version?: number;
  ruc: string;
  numeroComprobante: string;
  montoSinIgv: number;
  fecha: string;
}

export interface Venta {
  id: number;
  clienteId: number;
  documentoCliente: string;
  nombreCliente: string;
  tipoComprobante: TipoComprobante;
  numeroComprobante: string;
  fecha: string;
  montoSinIgv: number;
  igv: number;
  montoTotal: number;
  tasaAplicada: number;
  estado: EstadoVenta;
  sunat: ComprobanteSunat;
  formaPago: FormaPago;
  observaciones: string | null;
  /* Solo vienen al consultar una venta (GET /api/ventas/{id}); en el listado llegan vacíos */
  items: VentaItem[];
  cuotas: VentaCuota[];
  montoEnLetras: string | null;
  /* Usuario que emitió el comprobante (null en ventas anteriores a este dato) */
  emitidaPor: string | null;
  /* Baja del comprobante (solo relevante si la venta está anulada) */
  baja: ComunicacionBaja;
}

export type FormaPago = 'CONTADO' | 'CREDITO';

export interface VentaItem {
  orden: number;
  productoId: number | null;
  codigo: string | null;
  descripcion: string;
  unidad: string;
  cantidad: number;
  valorUnitario: number;
  valorVenta: number;
  igv: number;
}

export interface VentaCuota {
  numero: number;
  fechaVencimiento: string;
  monto: number;
}

/* Producto o servicio del catálogo; valorUnitario es SIN IGV. Los servicios (ZZ, HUR) no manejan stock. */
export interface Producto {
  id: number;
  version: number;
  codigo: string;
  descripcion: string;
  unidad: string;
  valorUnitario: number;
  activo: boolean;
  manejaStock: boolean;
  stock: number;
  stockMinimo: number;
  /* Código de barras de fábrica (EAN/UPC); el escáner de Almacén lo reconoce */
  codigoBarras: string | null;
}

/* El stock no se edita en el catálogo: cambia con los movimientos de Inventario y con las ventas */
export type ProductoRequest = Omit<Producto, 'id' | 'version' | 'activo' | 'manejaStock' | 'stock' | 'codigoBarras'> & { version?: number; codigoBarras?: string | null };

// ---------- Inventario ----------

export type EstadoStock = 'SIN_STOCK' | 'BAJO' | 'NORMAL';
export type TipoMovimiento = 'ENTRADA' | 'SALIDA';
export type OperacionInventario = 'ENTRADA' | 'SALIDA' | 'AJUSTE' | 'TRASLADO';
export type MotivoMovimiento = 'SALDO_INICIAL' | 'COMPRA' | 'DEVOLUCION_CLIENTE' | 'ANULACION_VENTA' | 'VENTA'
  | 'DEVOLUCION_PROVEEDOR' | 'MERMA' | 'CONSUMO_INTERNO' | 'AJUSTE' | 'OTRO' | 'TRASLADO_SALIDA' | 'TRASLADO_ENTRADA';

export interface ProductoStock {
  id: number;
  codigo: string;
  descripcion: string;
  unidad: string;
  activo: boolean;
  stock: number;
  stockMinimo: number;
  estado: EstadoStock;
  ultimoMovimiento: string | null;
  codigoBarras: string | null;
  porAlmacen?: { almacenId: number; almacen: string; stock: number }[];
}

export interface MovimientoStock {
  id: number;
  fecha: string;
  tipo: TipoMovimiento;
  motivo: MotivoMovimiento;
  motivoTexto: string;
  cantidad: number;
  saldo: number;
  referencia: string | null;
  observacion: string | null;
  registradoPor: string | null;
  ventaId: number | null;
  compraId: number | null;
  productoId: number;
  producto: string;
  almacenId?: number | null;
  almacen?: string | null;
  saldoAlmacen?: number | null;
  costoUnitario: number;
  costoTotal: number;
}

export interface Kardex {
  producto: ProductoStock;
  entradas: number;
  salidas: number;
  movimientos: MovimientoStock[];
}

/* En un AJUSTE, cantidad es el conteo físico: se registra la diferencia con el sistema */
export interface MovimientoRequest {
  operacion: OperacionInventario;
  motivo?: MotivoMovimiento | null;
  compraId?: number | null;
  referencia?: string | null;
  observacion?: string | null;
  lineas: { productoId: number; cantidad: number; costoUnitario?: number | null }[];
  /* Almacén donde se registra (null = principal); en TRASLADO es el de origen */
  almacenId?: number | null;
  almacenDestinoId?: number | null;
}

export interface CompraParaIngreso {
  id: number;
  numeroComprobante: string;
  proveedor: string;
  fecha: string;
  ingresada: boolean;
}

export interface MotivosInventario {
  entrada: Partial<Record<MotivoMovimiento, string>>;
  salida: Partial<Record<MotivoMovimiento, string>>;
}

export type EstadoSunat = 'NO_ENVIADO' | 'PENDIENTE' | 'ACEPTADO' | 'RECHAZADO' | 'EXCEPCION' | 'ERROR';

export interface ComprobanteSunat {
  estado: EstadoSunat;
  proveedor: string | null;
  documentId: string | null;
  fileName: string | null;
  mensaje: string | null;
  xmlUrl: string | null;
  cdrUrl: string | null;
  pdfUrl: string | null;
  fechaEnvio: string | null;
}

/* Comunicación de baja de un comprobante anulado: si el proveedor falla queda en ERROR para reintentar */
export type EstadoBaja = 'NO_REQUERIDA' | 'PENDIENTE' | 'ACEPTADA' | 'ERROR';

export interface ComunicacionBaja {
  estado: EstadoBaja;
  intentos: number;
  fechaUltimoIntento: string | null;
  fechaSiguienteIntento: string | null;
  fechaAceptacion: string | null;
  mensaje: string | null;
}

export interface EstadoFacturacion {
  proveedor: 'SIMULADOR' | 'APISUNAT';
  ambiente: string;
  emisorRuc: string;
  emisorRazonSocial: string;
}

export interface VentaRequest {
  documentoCliente: string;
  montoSinIgv?: number | null;
  fecha: string;
  items?: { productoId: number | null; codigo: string | null; descripcion: string; unidad: string; cantidad: number; valorUnitario: number }[];
  formaPago?: FormaPago;
  cuotas?: { fechaVencimiento: string; monto: number }[];
  observaciones?: string | null;
}

export interface Pago {
  id: number;
  tipoBeneficiario: TipoBeneficiario;
  trabajadorId: number | null;
  proveedorId: number | null;
  concepto: string;
  monto: number;
  fechaProgramada: string;
  fechaPago: string | null;
  estado: EstadoPago;
}

export interface PagoRequest {
  tipoBeneficiario: TipoBeneficiario;
  documentoIdentidad: string | null;
  rucProveedor: string | null;
  concepto: string;
  monto: number;
  fechaProgramada: string;
}

export type CanalLotePago = 'BANCO' | 'BILLETERA';
export interface LotePago {
  id: number;
  codigoLote: string;
  canal: CanalLotePago;
  bancoOrigen: string;
  cuentaCargo: string;
  fechaProceso: string;
  cantidadPagos: number;
  montoTotal: number;
  nombreArchivo: string;
  generadoPor: string;
  generadoEn: string;
  contenidoTxt: string | null;
}

export interface ResumenTributario {
  desde: string;
  hasta: string;
  totalComprasSinIgv: number;
  igvCompras: number;
  totalVentasSinIgv: number;
  igvVentas: number;
  igvPorPagar: number;
  saldoAFavor: number;
  cantidadCompras: number;
  cantidadVentas: number;
}

export interface Simulacion {
  montoIngresado: number;
  incluyeIgv: boolean;
  tasa: number;
  base: number;
  igv: number;
  total: number;
}

export interface ConfiguracionTributaria {
  codigo: string;
  tasa: number;
  vigente: boolean;
}

export interface Usuario {
  id: number;
  username: string;
  rol: Rol;
  activo: boolean;
  trabajadorId: number | null;
  trabajadorNombre: string | null;
}

export interface UsuarioRequest {
  username: string;
  password: string;
  rol: Rol;
  trabajadorId: number | null;
}

export type EstadoPlanilla = 'BORRADOR' | 'APROBADA';

export interface PlanillaDetalle {
  id: number;
  trabajadorId: number;
  nombres: string;
  documentoIdentidad: string;
  cargo: string | null;
  area: string | null;
  fechaIngreso: string;
  sueldoBase: number;
  asignacionFamiliar: number;
  diasLaborados: number;
  remuneracionBruta: number;
  sistemaPension: SistemaPension;
  afp: string | null;
  tasaPension: number;
  descuentoPension: number;
  essalud: number;
  /* Retención de renta de 5ta categoría del mes */
  rentaQuinta: number;
  neto: number;
  pagoId: number | null;
  estadoPago: EstadoPago | null;
  /* Asistencia del mes (solo si la planilla descuenta asistencia) */
  faltas: number;
  diasSinGoce: number;
  minutosTardanza: number;
  descuentoInasistencias: number;
  descuentoTardanzas: number;
  /* Sobretiempo (25 % / 35 %) y compensación por reducción de vacaciones: son remuneración */
  horasSobretiempo: number;
  pagoSobretiempo: number;
  compensacionVacacional: number;
  /* Se descuentan del neto legal (después de pensión y renta) */
  retencionJudicial: number;
  descuentoAdelantos: number;
  netoLegal: number;
}

export interface Planilla {
  id: number;
  anio: number;
  mes: number;
  estado: EstadoPlanilla;
  fechaGeneracion: string;
  generadaPor: string;
  fechaAprobacion: string | null;
  aprobadaPor: string | null;
  fechaPago: string | null;
  totalBruto: number;
  totalDescuentos: number;
  totalNeto: number;
  totalEssalud: number;
  cantidadTrabajadores: number;
  pagosRealizados: number;
  detalles: PlanillaDetalle[];
  omitidos: string[];
  descuentaAsistencia: boolean;
}

export interface ErrorApi {
  status: number;
  mensaje: string;
  errores?: Record<string, string>;
}

export interface FilaResumenAsistencia {
  trabajadorId: number;
  nombres: string;
  documento: string;
  area: string;
  diasLaborables: number;
  diasAsistidos: number;
  faltas: number;
  tardanzas: number;
  minutosTardanza: number;
  horasTrabajadas: number;
  diasSinSalida: number;
  /* Días con vacaciones, descanso médico o permiso aprobados: no son faltas */
  diasJustificados: number;
}

/* Resumen mensual de asistencia según el horario de la sede */
export interface ResumenAsistencia {
  anio: number;
  mes: number;
  horaEntrada: string;
  toleranciaMinutos: number;
  trabajadores: FilaResumenAsistencia[];
}

export type TipoNota = 'CREDITO' | 'DEBITO';

/* Nota de crédito (resta) o de débito (suma) sobre una factura o boleta */
export interface Nota {
  id: number;
  tipo: TipoNota;
  numero: string;
  fecha: string;
  motivoCodigo: string;
  motivo: string;
  sustento: string;
  ventaId: number;
  tipoComprobanteAfectado: TipoComprobante;
  numeroAfectado: string;
  documentoCliente: string;
  nombreCliente: string;
  montoSinIgv: number;
  igv: number;
  montoTotal: number;
  tasaAplicada: number;
  registradaPor: string | null;
  sunat: ComprobanteSunat;
  /* Solo al consultar una nota (GET /api/notas/{id}) */
  items: VentaItem[];
  montoEnLetras: string | null;
}

export interface NotaRequest {
  ventaId: number;
  tipo: TipoNota;
  motivoCodigo: string;
  sustento: string;
  fecha?: string;
  // productoId: el producto vendido; en una devolución por ítem su stock vuelve al almacén
  items?: { productoId: number | null; codigo: string | null; descripcion: string; unidad: string; cantidad: number; valorUnitario: number }[];
}

export type MotivosNota = Record<TipoNota, Record<string, string>>;

// ---------- Cuentas por cobrar ----------
export type MedioPago = 'EFECTIVO' | 'TRANSFERENCIA' | 'DEPOSITO' | 'TARJETA' | 'YAPE_PLIN';
export type EstadoCuenta = 'VENCIDA' | 'AL_DIA' | 'PAGADA';
export type EstadoTramo = 'PAGADA' | 'PARCIAL' | 'PENDIENTE' | 'VENCIDA';

export interface CuentaPorCobrar {
  ventaId: number;
  numeroComprobante: string;
  fecha: string;
  clienteId: number;
  documentoCliente: string;
  nombreCliente: string;
  deuda: number;
  cobrado: number;
  saldo: number;
  vencido: number;
  proximoVencimiento: string | null;
  diasAtraso: number;
  estado: EstadoCuenta;
}

export interface Cobro {
  id: number;
  fecha: string;
  monto: number;
  medio: MedioPago;
  referencia: string | null;
  registradoPor: string | null;
  registradoEn: string;
}

export interface TramoCobranza {
  descripcion: string;
  vence: string;
  monto: number;
  cobrado: number;
  pendiente: number;
  estado: EstadoTramo;
  diasVencido: number;
}

export interface EstadoDeCuenta {
  cuenta: CuentaPorCobrar;
  notasCredito: number;
  notasDebito: number;
  tramos: TramoCobranza[];
  cobros: Cobro[];
}

export interface ResumenCobranza {
  porCobrar: number;
  vencido: number;
  cobradoEsteMes: number;
  facturasPendientes: number;
  facturasVencidas: number;
  porCliente: { clienteId: number; documento: string; nombre: string; facturas: number; saldo: number; vencido: number }[];
}

/* PUBLICO: empresa de transporte (RUC) · PRIVADO: vehículo propio (placa y conductor) */
export type ModalidadTraslado = 'PUBLICO' | 'PRIVADO';

export interface GuiaItem {
  orden: number;
  codigo: string | null;
  descripcion: string;
  unidad: string;
  cantidad: number;
}

/* Guía de remisión remitente (serie T001) */
export interface Guia {
  id: number;
  numero: string;
  fechaEmision: string;
  fechaTraslado: string;
  motivoCodigo: string;
  motivo: string;
  ventaId: number | null;
  comprobanteRelacionado: string | null;
  destinatarioTipoDocumento: string;
  destinatarioDocumento: string;
  destinatarioNombre: string;
  pesoBrutoKg: number;
  numeroBultos: number | null;
  modalidad: ModalidadTraslado;
  transportistaRuc: string | null;
  transportistaRazonSocial: string | null;
  vehiculoPlaca: string | null;
  conductorDni: string | null;
  conductorNombres: string | null;
  conductorLicencia: string | null;
  partidaUbigeo: string;
  partidaDireccion: string;
  llegadaUbigeo: string;
  llegadaDireccion: string;
  observaciones: string | null;
  registradaPor: string | null;
  sunat: ComprobanteSunat;
  /* Solo al consultar una guía (GET /api/guias/{id}) */
  items: GuiaItem[];
}

export interface GuiaRequest {
  ventaId?: number | null;
  motivoCodigo: string;
  fechaTraslado?: string;
  destinatarioDocumento?: string;
  destinatarioNombre?: string;
  pesoBrutoKg: number;
  numeroBultos?: number | null;
  modalidad: ModalidadTraslado;
  transportistaRuc?: string;
  transportistaRazonSocial?: string;
  vehiculoPlaca?: string;
  conductorDni?: string;
  conductorNombres?: string;
  conductorLicencia?: string;
  partidaUbigeo: string;
  partidaDireccion: string;
  llegadaUbigeo: string;
  llegadaDireccion: string;
  observaciones?: string | null;
  items?: { codigo: string | null; descripcion: string; unidad: string; cantidad: number }[];
}

// ---- Tareas ----

export type PrioridadTarea = 'BAJA' | 'MEDIA' | 'ALTA';
export type EstadoTarea = 'PENDIENTE' | 'EN_PROCESO' | 'HECHA' | 'CANCELADA';

export interface Tarea {
  id: number;
  titulo: string;
  descripcion: string | null;
  trabajadorId: number;
  trabajador: string | null;
  area: string | null;
  prioridad: PrioridadTarea;
  fechaLimite: string | null;
  estado: EstadoTarea;
  creadaPor: string;
  creadaEn: string;
  actualizadaEn: string;
  completadaEn: string | null;
  comentario: string | null;
  vencida: boolean;
}

export interface TareaRequest {
  titulo: string;
  descripcion: string | null;
  trabajadorId: number;
  prioridad: PrioridadTarea;
  fechaLimite: string | null;
}

export interface TrabajadorAsignable {
  id: number;
  nombres: string;
  cargo: string | null;
  area: string | null;
}

// ---- Vacaciones y permisos ----

export type TipoAusencia = 'VACACIONES' | 'DESCANSO_MEDICO' | 'PERMISO_CON_GOCE' | 'PERMISO_SIN_GOCE'
  | 'MATERNIDAD' | 'PATERNIDAD' | 'FAMILIAR_GRAVE' | 'LACTANCIA';
export type EstadoAusencia = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'ANULADA';

/* Tipos de ausencia y licencias de la ley peruana. documento = exige adjuntar el sustento */
export const TIPOS_AUSENCIA: { valor: TipoAusencia; texto: string; ayuda: string; documento: string | null; maxDias: number }[] = [
  { valor: 'VACACIONES', texto: 'Vacaciones', ayuda: 'Se pagan. 30 días por año de servicio (D. Leg. 713).', documento: null, maxDias: 90 },
  { valor: 'DESCANSO_MEDICO', texto: 'Descanso médico', ayuda: 'Se paga. Desde el día 21 del año lo subsidia EsSalud.',
    documento: 'Certificado médico o CITT de EsSalud', maxDias: 90 },
  { valor: 'PERMISO_CON_GOCE', texto: 'Permiso con goce', ayuda: 'Se paga. Por acuerdo con la empresa.', documento: null, maxDias: 90 },
  { valor: 'PERMISO_SIN_GOCE', texto: 'Permiso sin goce', ayuda: 'No es falta, pero esos días no se pagan.', documento: null, maxDias: 90 },
  { valor: 'MATERNIDAD', texto: 'Licencia por maternidad',
    ayuda: 'Ley 26644: 98 días (49 antes y 49 después del parto); 30 más por parto múltiple o hijo con discapacidad. Subsidia EsSalud.',
    documento: 'CITT o certificado médico con la fecha probable de parto', maxDias: 128 },
  { valor: 'PATERNIDAD', texto: 'Licencia por paternidad',
    ayuda: 'Ley 29409: 10 días con goce; 20 por parto prematuro o múltiple; 30 por enfermedad grave o discapacidad.',
    documento: 'Acta o partida de nacimiento', maxDias: 30 },
  { valor: 'FAMILIAR_GRAVE', texto: 'Licencia por familiar grave',
    ayuda: 'Ley 30012: hasta 7 días al año con goce, por hijo, padre, madre, cónyuge o conviviente con enfermedad grave o accidente.',
    documento: 'Certificado médico del familiar y documento del parentesco', maxDias: 7 },
  { valor: 'LACTANCIA', texto: 'Hora de lactancia',
    ayuda: 'Ley 27240: 1 hora diaria hasta que el hijo cumpla 1 año. Entra una hora después sin que cuente como tardanza.',
    documento: 'Acta o partida de nacimiento', maxDias: 366 }
];

export function documentoDe(tipo: TipoAusencia): string | null {
  return TIPOS_AUSENCIA.find((t) => t.valor === tipo)?.documento ?? null;
}

export interface Ausencia {
  id: number;
  trabajadorId: number;
  trabajador: string | null;
  area: string | null;
  tipo: TipoAusencia;
  tipoTexto: string;
  conGoce: boolean;
  desde: string;
  hasta: string;
  dias: number;
  motivo: string | null;
  estado: EstadoAusencia;
  solicitadaPor: string;
  solicitadaEn: string;
  resueltaPor: string | null;
  resueltaEn: string | null;
  comentario: string | null;
  /* Certificado médico o CITT adjunto */
  documentoNombre: string | null;
  /* Descanso médico que pasa de 20 días en el año: desde el día 21 lo subsidia EsSalud */
  subsidioEssalud: boolean;
}

export interface AusenciaRequest {
  trabajadorId?: number | null;
  tipo: TipoAusencia;
  desde: string;
  hasta: string;
  motivo: string | null;
  /* Archivo en Base64 (data URL): obligatorio en el descanso médico */
  documento?: string | null;
  documentoNombre?: string | null;
}

// ---- Vacaciones según ley (D. Leg. 713) ----

export type EstadoPeriodo = 'EN_CURSO' | 'SIN_RECORD' | 'DISPONIBLE' | 'POR_VENCER' | 'VENCIDO' | 'PROGRAMADO' | 'GOZADO';

export interface PeriodoVacacional {
  numero: number;
  desde: string;
  hasta: string;
  /* Desde esta fecha tiene derecho a los 30 días */
  derechoDesde: string;
  /* Último día para gozarlos; después corresponde indemnización */
  venceEl: string;
  gozados: number;
  programados: number;
  solicitados: number;
  saldo: number;
  fraccionados: number;
  diasEfectivos: number;
  recordRequerido: number;
  recordCumplido: boolean;
  estado: EstadoPeriodo;
  diasParaVencer: number;
  /* Días vendidos por acuerdo de reducción (D. Leg. 1405) */
  reducidos: number;
}

export interface ResumenVacaciones {
  trabajadorId: number;
  nombres: string;
  area: string | null;
  fechaIngreso: string | null;
  diasPorSemana: number;
  disponibles: number;
  solicitados: number;
  periodos: PeriodoVacacional[];
  alerta: string | null;
  nivel: 'peligro' | 'alerta' | 'info' | 'ok';
}

// ---- Verificación facial ----

export type EstadoRostro = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';

export interface MiRostro {
  estado: EstadoRostro;
  registradoEn: string;
  motivoRechazo: string | null;
}

export interface RostroRegistrado {
  trabajadorId: number;
  nombres: string;
  documento: string;
  area: string | null;
  estado: EstadoRostro;
  registradoEn: string;
}

export interface MarcacionPorVerificar {
  id: number;
  trabajadorId: number;
  nombres: string;
  documento: string | null;
  fechaHora: string;
  tipo: TipoMarcacion;
  motivo: string | null;
  distanciaFacial: number | null;
  fotoId: number | null;
  tieneReferencia: boolean;
}

export interface SaldoVacaciones {
  anio: number;
  diasAnuales: number;
  usados: number;
  pendientes: number;
  disponibles: number;
}

// ---- Avisos, bitácora, reportes ----

export type NivelAviso = 'peligro' | 'alerta' | 'info';

export interface Notificacion {
  codigo: string;
  nivel: NivelAviso;
  titulo: string;
  detalle: string;
  ruta: string;
  cantidad: number;
}

export interface RegistroBitacora {
  id: number;
  fecha: string;
  usuario: string | null;
  metodo: string;
  ruta: string;
  estadoHttp: number;
  ip: string | null;
}

export interface SolicitudClave {
  id: number;
  usuarioId: number;
  usuario: string;
  rol: Rol;
  solicitadaEn: string;
}

export interface VentasPorVendedor {
  vendedor: string;
  comprobantes: number;
  totalSinIgv: number;
  total: number;
}

export interface VentasPorProducto {
  codigo: string | null;
  descripcion: string;
  unidad: string;
  cantidad: number;
  totalSinIgv: number;
}

export interface VentaPorDespachar {
  ventaId: number;
  numeroComprobante: string;
  fecha: string;
  cliente: string;
  lineas: number;
  total: number;
  emitidaPor: string | null;
}

/* Línea de un pedido por despachar (sin precios); alistado = lo ya sacado del estante */
export interface LineaDespacho {
  orden: number;
  productoId: number | null;
  codigo: string | null;
  codigoBarras: string | null;
  descripcion: string;
  unidad: string;
  cantidad: number;
  alistado: number;
}

export type EstadoAlistamiento = 'PENDIENTE' | 'EN_PROCESO' | 'LISTO';

/* Pedido que Almacén debe alistar y despachar: productos y cantidades, sin precios */
export interface Despacho {
  ventaId: number;
  numeroComprobante: string;
  fecha: string;
  documentoCliente: string;
  cliente: string;
  emitidaPor: string | null;
  items: LineaDespacho[];
  estadoAlistamiento: EstadoAlistamiento;
  alistadoPor: string | null;
  listoEn: string | null;
  unidadesPedidas: number;
  unidadesAlistadas: number;
}

export interface Escaneo {
  despacho: Despacho;
  producto: string;
  alistado: number;
  cantidad: number;
  completo: boolean;
}

/* Posible abandono de trabajo (D.S. 003-97-TR, art. 25 h) */
export interface AlertaAbandono {
  trabajadorId: number;
  nombres: string;
  area: string | null;
  causal: string;
  faltasSeguidas: number;
  faltasEn30Dias: number;
  faltasEn180Dias: number;
  ultimasFaltas: string[];
}

/* ---------- Gestión laboral: sobretiempo, descuentos programados y reducción de vacaciones ---------- */

export interface Sobretiempo {
  id: number;
  trabajadorId: number;
  trabajador: string | null;
  area: string | null;
  fecha: string;
  horas: number;
  horas25: number;
  horas35: number;
  importe: number;
  motivo: string | null;
  registradoPor: string;
  registradoEn: string;
}

export interface SobretiempoRequest {
  trabajadorId: number;
  fecha: string;
  horas: number;
  motivo: string | null;
}

export type TipoDescuento = 'ADELANTO' | 'RETENCION_JUDICIAL' | 'RETENCION_ALIMENTOS';

export const TIPOS_DESCUENTO: { valor: TipoDescuento; texto: string; ayuda: string }[] = [
  { valor: 'ADELANTO', texto: 'Adelanto de sueldo', ayuda: 'Se descuenta la cuota cada mes hasta cubrir el monto adelantado.' },
  { valor: 'RETENCION_JUDICIAL', texto: 'Retención judicial fija', ayuda: 'Monto mensual ordenado por un juez (embargo).' },
  { valor: 'RETENCION_ALIMENTOS', texto: 'Retención por alimentos', ayuda: 'Porcentaje del neto ordenado por un juez de familia: hasta 60 %.' }
];

export interface DescuentoProgramado {
  id: number;
  trabajadorId: number;
  trabajador: string | null;
  area: string | null;
  tipo: TipoDescuento;
  tipoTexto: string;
  cuota: number | null;
  porcentaje: number | null;
  saldo: number | null;
  desde: string;
  hasta: string | null;
  referencia: string;
  activo: boolean;
  registradoPor: string;
  registradoEn: string;
  finalizadoPor: string | null;
  finalizadoEn: string | null;
}

export interface DescuentoRequest {
  trabajadorId: number;
  tipo: TipoDescuento;
  cuota: number | null;
  porcentaje: number | null;
  saldo: number | null;
  desde: string;
  hasta: string | null;
  referencia: string;
}

export interface AcuerdoVacacional {
  id: number;
  trabajadorId: number;
  trabajador: string | null;
  area: string | null;
  periodoDesde: string;
  periodoHasta: string;
  dias: number;
  referencia: string;
  fechaPago: string;
  sueldoBase: number;
  compensacion: number;
  anulado: boolean;
  registradoPor: string;
  registradoEn: string;
}

export interface AcuerdoRequest {
  trabajadorId: number;
  periodoDesde: string;
  dias: number;
  referencia: string;
  fechaPago: string;
}

/* ---------- Beneficios sociales ---------- */

export interface LineaBeneficio {
  trabajadorId: number;
  nombres: string;
  documentoIdentidad: string;
  area: string | null;
  sueldo: number;
  meses: number;
  dias: number;
  remuneracionComputable: number;
  monto: number;
  bonificacion: number;
  total: number;
  pagado: boolean;
}

export interface ResultadoBeneficio {
  tipo: 'GRATIFICACION' | 'CTS';
  anio: number;
  mes: number;
  desde: string;
  hasta: string;
  fechaLimite: string;
  lineas: LineaBeneficio[];
  total: number;
  pagados: number;
}

export interface ConceptoLiquidacion {
  concepto: string;
  calculo: string;
  monto: number;
}

export interface Liquidacion {
  trabajadorId: number;
  nombres: string;
  documentoIdentidad: string;
  area: string | null;
  fechaIngreso: string;
  fechaCese: string;
  motivoCese: string | null;
  sueldo: number;
  cesado: boolean;
  conceptos: ConceptoLiquidacion[];
  total: number;
  fechaLimite: string;
  pagado: boolean;
}

/* ---------- Sedes y almacenes ---------- */

export interface SedeRequest {
  nombre: string;
  direccion: string | null;
  latitud: number;
  longitud: number;
  radioMetros: number;
  precisionMaxima: number;
  horaEntrada: string | null;
  horaSalida: string | null;
  toleranciaMinutos: number | null;
}

export interface SedeDetalle extends SedeRequest {
  id: number;
  activa: boolean;
}

export interface Almacen {
  id: number;
  codigo: string;
  nombre: string;
  direccion: string | null;
  sedeId: number | null;
  principal: boolean;
  activo: boolean;
  productosConStock: number;
}

export interface AlmacenRequest {
  codigo: string;
  nombre: string;
  direccion: string | null;
  sedeId: number | null;
}

/* ---------- Cotizaciones y órdenes de compra ---------- */

/* precio sin IGV */
export interface LineaDocumento {
  productoId: number | null;
  codigo: string | null;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precio: number;
}

export interface LineaDocumentoResponse extends LineaDocumento {
  orden: number;
  subtotal: number;
}

export type EstadoCotizacion = 'BORRADOR' | 'ENVIADA' | 'ACEPTADA' | 'RECHAZADA' | 'CONVERTIDA';

export interface Cotizacion {
  id: number;
  numero: string;
  clienteId: number;
  documentoCliente: string;
  cliente: string;
  fecha: string;
  validaHasta: string;
  estado: EstadoCotizacion;
  vencida: boolean;
  observaciones: string | null;
  montoSinIgv: number;
  igv: number;
  montoTotal: number;
  tasaAplicada: number;
  creadaPor: string;
  creadaEn: string;
  ventaId: number | null;
  cantidadItems: number;
  items: LineaDocumentoResponse[];
}

export interface CotizacionRequest {
  documentoCliente: string;
  validaHasta: string;
  observaciones: string | null;
  items: LineaDocumento[];
}

export type EstadoOrdenCompra = 'PENDIENTE' | 'APROBADA' | 'RECIBIDA' | 'ANULADA';

export interface OrdenCompra {
  id: number;
  numero: string;
  proveedorId: number;
  rucProveedor: string;
  proveedor: string;
  fecha: string;
  fechaEntrega: string | null;
  estado: EstadoOrdenCompra;
  atrasada: boolean;
  observaciones: string | null;
  montoSinIgv: number;
  igv: number;
  montoTotal: number;
  creadaPor: string;
  creadaEn: string;
  aprobadaPor: string | null;
  aprobadaEn: string | null;
  recibidaPor: string | null;
  recibidaEn: string | null;
  compraId: number | null;
  almacenId: number | null;
  cantidadItems: number;
  items: LineaDocumentoResponse[];
}

export interface OrdenCompraRequest {
  rucProveedor: string;
  fechaEntrega: string | null;
  observaciones: string | null;
  items: LineaDocumento[];
}

export interface RecibirOrdenRequest {
  numeroFactura: string;
  fechaFactura: string;
  montoSinIgv: number | null;
  almacenId: number | null;
}

/* ---------- Conciliación bancaria ---------- */

export type TipoConciliacion = 'PAGO' | 'COBRO' | 'MANUAL';

export interface LineaExtracto {
  fecha: string;
  descripcion: string;
  referencia: string | null;
  monto: number;
}

export interface ResultadoImportacion {
  importados: number;
  duplicados: number;
  conciliadosAutomaticamente: number;
}

export interface CandidatoConciliacion {
  tipo: TipoConciliacion;
  id: number;
  fecha: string;
  monto: number;
  descripcion: string;
  referencia: string | null;
  diasDiferencia: number;
  coincideReferencia: boolean;
}

export interface MovimientoBancario {
  id: number;
  fecha: string;
  descripcion: string;
  referencia: string | null;
  monto: number;
  conciliadoTipo: TipoConciliacion | null;
  conciliadoId: number | null;
  conciliadoCon: string | null;
  conciliadoPor: string | null;
  conciliadoEn: string | null;
  nota: string | null;
  candidatos: number;
}

export interface ResumenConciliacion {
  abonos: number;
  cargos: number;
  neto: number;
  conciliados: number;
  pendientes: number;
  sistemaSinBanco: CandidatoConciliacion[];
}

/* ---------- Metas y comisiones ---------- */

export interface AvanceVendedor {
  usuario: string;
  nombre: string;
  anio: number;
  mes: number;
  comprobantes: number;
  vendido: number;
  notasCredito: number;
  neto: number;
  meta: number | null;
  porcentajeComision: number | null;
  umbral: number | null;
  avance: number | null;
  alcanzaUmbral: boolean;
  comision: number;
  pagoId: number | null;
  estadoPago: string | null;
  tieneFicha: boolean;
}

export interface MetaRequest {
  meta: number;
  porcentajeComision: number;
  umbral: number | null;
}

/* ---------- SIRE, PLE y parámetros normativos ---------- */

export type EstadoPeriodoTributario = 'ABIERTO' | 'CONCILIADO' | 'CERRADO';
export type TipoRegistroSire = 'RVIE' | 'RCE';
export type OrigenPropuestaSire = 'SISTEMA' | 'IMPORTADA' | 'API_SUNAT';
export type EstadoPropuestaSire = 'GENERADA' | 'COMPARADA' | 'CONCILIADA' | 'REEMPLAZADA';
export type ResultadoCruceSire = 'COINCIDE' | 'DIFERENCIA_MONTO' | 'DIFERENCIA_ESTADO' | 'SOLO_PROPUESTA' | 'SOLO_SISTEMA';

export interface ProblemaValidacion {
  codigo: string;
  severidad: 'ERROR' | 'ADVERTENCIA';
  entidad: string;
  entidadId: number | null;
  comprobante: string;
  mensaje: string;
}

export interface ValidacionPeriodo {
  anio: number;
  mes: number;
  estadoPeriodo: EstadoPeriodoTributario;
  sireObligatorio: boolean;
  validoVentas: boolean;
  validoCompras: boolean;
  errores: ProblemaValidacion[];
  advertencias: ProblemaValidacion[];
}

export interface PeriodoTributario {
  anio: number;
  mes: number;
  estado: EstadoPeriodoTributario;
  sireObligatorio: boolean;
  rvieConciliado: boolean;
  rceConciliado: boolean;
  rvieConciliadoEn: string | null;
  rvieConciliadoPor: string | null;
  rceConciliadoEn: string | null;
  rceConciliadoPor: string | null;
  cerradoEn: string | null;
  cerradoPor: string | null;
  observacion: string | null;
}

export interface SirePropuestaItem {
  id: number;
  orden: number;
  tipoComprobante: string;
  serie: string;
  numero: string;
  fechaEmision: string;
  tipoDocContraparte: string;
  documentoContraparte: string;
  razonSocial: string;
  baseImponible: number;
  igv: number;
  importeTotal: number;
  moneda: string;
  estadoComprobante: 'ACTIVO' | 'ANULADO';
  resultadoCruce: ResultadoCruceSire;
  refSistemaTipo: string | null;
  refSistemaId: number | null;
  baseSistema: number | null;
  igvSistema: number | null;
  totalSistema: number | null;
  detalleDiferencia: string | null;
}

export interface SirePropuesta {
  id: number;
  anio: number;
  mes: number;
  registro: TipoRegistroSire;
  origen: OrigenPropuestaSire;
  ticket: string | null;
  estado: EstadoPropuestaSire;
  totalPropuesta: number;
  totalSistema: number;
  cantidadPropuesta: number;
  cantidadSistema: number;
  cantidadDiferencias: number;
  generadaPor: string;
  generadaEn: string;
  conciliadaPor: string | null;
  conciliadaEn: string | null;
  items: SirePropuestaItem[];
}

export interface ParametroNormativo {
  id: number;
  codigo: string;
  categoria: 'TRIBUTARIO' | 'LABORAL' | 'SIRE' | 'PLE' | 'SEGURIDAD' | 'RETENCION' | 'CONTABILIDAD' | 'DEPRECIACION';
  valor: string;
  tipoDato: 'TEXTO' | 'NUMERO' | 'DECIMAL' | 'BOOLEANO' | 'FECHA' | 'PERIODO';
  descripcion: string;
  vigenteDesde: string;
  vigenteHasta: string | null;
  fuenteNormativa: string | null;
  activo: boolean;
  actualizadoPor: string | null;
  actualizadoEn: string | null;
}

