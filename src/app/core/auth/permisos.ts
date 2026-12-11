import { Rol } from '../models';

/* Misma matriz que backend/config/SecurityConfig.java.
   El backend es quien realmente protege; esto solo decide qué se muestra. */
export const PERMISOS = {
  'personal.ver': ['ADMIN', 'RRHH'],
  'personal.editar': ['ADMIN', 'RRHH'],
  'personal.listar': ['ADMIN', 'RRHH', 'CONTABILIDAD'],
  'asistencia.ver': ['ADMIN', 'RRHH'],
  'documentos.ver': ['ADMIN', 'RRHH'],
  // Vacaciones, descansos médicos y permisos: RRHH los aprueba o registra
  'ausencias.ver': ['ADMIN', 'RRHH'],
  // Tareas: las asignan RRHH, los jefes de área y el administrador
  'tareas.ver': ['ADMIN', 'RRHH', 'CONTABILIDAD', 'ADMINISTRACION'],
  // Reportes de ventas por vendedor y por producto
  'ventas.reportes': ['ADMIN', 'CONTABILIDAD', 'ADMINISTRACION'],

  // Almacén no ve ventas, clientes ni precios: trabaja con su lista de despacho (en Guías)
  'ventas.ver': ['ADMIN', 'CONTABILIDAD', 'ADMINISTRACION', 'VENDEDOR'],
  // Emitir boletas y facturas: Administración y los vendedores
  'ventas.editar': ['ADMIN', 'ADMINISTRACION', 'VENDEDOR'],
  'ventas.anular': ['ADMIN', 'CONTABILIDAD'],
  // Reintentar la comunicación de baja de un comprobante anulado
  'ventas.reintentar-baja': ['ADMIN', 'CONTABILIDAD'],
  'clientes.ver': ['ADMIN', 'CONTABILIDAD', 'ADMINISTRACION', 'VENDEDOR'],
  'clientes.crear': ['ADMIN', 'ADMINISTRACION', 'VENDEDOR'],
  'clientes.editar': ['ADMIN', 'ADMINISTRACION'],
  'productos.ver': ['ADMIN', 'CONTABILIDAD', 'ADMINISTRACION', 'VENDEDOR'],
  'productos.editar': ['ADMIN', 'ADMINISTRACION'],
  'notas.ver': ['ADMIN', 'CONTABILIDAD', 'ADMINISTRACION'],
  'notas.emitir': ['ADMIN', 'CONTABILIDAD', 'ADMINISTRACION'],
  'guias.ver': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD', 'ALMACEN', 'VENDEDOR'],
  'guias.emitir': ['ADMIN', 'ADMINISTRACION', 'ALMACEN', 'VENDEDOR'],

  // Almacén mueve el stock (ingresos, salidas, conteos); quien vende o revisa lo consulta
  'inventario.ver': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD', 'ALMACEN', 'VENDEDOR'],
  'inventario.mover': ['ADMIN', 'ADMINISTRACION', 'ALMACEN'],
  // Alistar pedidos escaneando los productos con el celular
  'despachos.alistar': ['ADMIN', 'ADMINISTRACION', 'ALMACEN'],

  'compras.ver': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD'],
  'compras.editar': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD'],
  'proveedores.ver': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD'],
  'proveedores.editar': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD'],

  'pagos.ver': ['ADMIN', 'CONTABILIDAD'],
  'cobranzas.ver': ['ADMIN', 'CONTABILIDAD', 'ADMINISTRACION'],
  'cobranzas.registrar': ['ADMIN', 'CONTABILIDAD'],
  'planillas.ver': ['ADMIN', 'RRHH', 'CONTABILIDAD'],
  'planillas.generar': ['ADMIN', 'RRHH'],
  'planillas.aprobar': ['ADMIN', 'CONTABILIDAD'],
  // Sobretiempo, adelantos, retenciones judiciales y reducción de vacaciones
  'nomina.gestionar': ['ADMIN', 'RRHH'],
  // Gratificaciones, CTS y liquidaciones: las ven RRHH y Contabilidad; las paga Contabilidad
  'beneficios.ver': ['ADMIN', 'RRHH', 'CONTABILIDAD'],
  'beneficios.pagar': ['ADMIN', 'CONTABILIDAD'],
  'tributario.ver': ['ADMIN', 'CONTABILIDAD'],
  'tributario.configurar': ['ADMIN'],
  'sire.ver': ['ADMIN', 'CONTABILIDAD'],
  'sire.reabrir': ['ADMIN'],
  'parametros.ver': ['ADMIN', 'CONTABILIDAD'],
  'parametros.editar': ['ADMIN'],

  // Sedes (varias) y almacenes
  'sedes.ver': ['ADMIN', 'RRHH'],
  'sedes.editar': ['ADMIN'],
  'almacenes.ver': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD', 'ALMACEN', 'VENDEDOR'],
  'almacenes.editar': ['ADMIN', 'ADMINISTRACION', 'ALMACEN'],
  // Cotizaciones: las hacen quienes venden; Contabilidad las consulta
  'cotizaciones.ver': ['ADMIN', 'CONTABILIDAD', 'ADMINISTRACION', 'VENDEDOR'],
  'cotizaciones.editar': ['ADMIN', 'ADMINISTRACION', 'VENDEDOR'],
  'ordenes.ver': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD', 'ALMACEN'],
  'conciliacion.ver': ['ADMIN', 'CONTABILIDAD'],
  'metas.ver': ['ADMIN', 'ADMINISTRACION', 'CONTABILIDAD'],
  'sunat.ple': ['ADMIN', 'CONTABILIDAD'],

  'usuarios.ver': ['ADMIN'],
  'seguridad.mfa': ['ADMIN', 'CONTABILIDAD'],
  'privacidad.arco': ['ADMIN', 'RRHH', 'CONTABILIDAD', 'ADMINISTRACION', 'TRABAJADOR', 'VENDEDOR', 'ALMACEN'],
  'bitacora.ver': ['ADMIN'],
  'sede.ver': ['ADMIN', 'RRHH'],
  'sede.configurar': ['ADMIN'],

  // El panel general es para las áreas; el personal entra a "Mi espacio"
  'panel.ver': ['ADMIN', 'RRHH', 'CONTABILIDAD', 'ADMINISTRACION']
} as const satisfies Record<string, readonly Rol[]>;

export type Permiso = keyof typeof PERMISOS;

export function rolPuede(rol: Rol | null | undefined, permiso: Permiso): boolean {
  return !!rol && (PERMISOS[permiso] as readonly Rol[]).includes(rol);
}

export const NOMBRES_ROL: Record<Rol, string> = {
  ADMIN: 'Administrador',
  RRHH: 'Recursos Humanos',
  CONTABILIDAD: 'Contabilidad',
  ADMINISTRACION: 'Administración',
  TRABAJADOR: 'Trabajador',
  VENDEDOR: 'Vendedor',
  ALMACEN: 'Almacén'
};
