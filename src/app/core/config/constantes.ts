/* Backend publicado (Render). Si el servicio tiene otro nombre, cambiar esta URL */
export const API_PRODUCCION = 'https://gestion-empresarial-backend.onrender.com';

/* En la computadora (localhost) usa el backend local; publicado, el de la nube */
export const API_URL = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname ?? '')
  ? 'http://localhost:8080'
  : API_PRODUCCION;

/* Nombre comercial del sistema: cambiar aquí y se actualiza en todas las pantallas */
export const SISTEMA = {
  nombre: 'Nexo',
  descripcion: 'Gestión empresarial'
};

/* Datos del empleador que salen en las boletas de pago: completar con los de la empresa */
export const EMPRESA = {
  razonSocial: 'Gestión Empresarial',
  ruc: ''
};

/* Solo para mostrar la vista previa en los formularios; el monto real lo calcula el backend */
export const TASA_IGV_REFERENCIAL = 0.18;
