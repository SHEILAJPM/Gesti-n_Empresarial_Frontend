import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { ApiService } from '../../core/api/api.service';
import { CrearSolicitudArco, EstadoSolicitudArco, SeguimientoArco, SolicitudArco, TipoDerechoArco } from '../../core/models';

@Component({
  selector: 'app-privacidad-arco',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="pagina">
      <header><p class="eyebrow">Privacidad</p><h1>Datos personales y derechos ARCO</h1>
        <p>Solicita acceso, rectificación, cancelación u oposición al tratamiento de tus datos personales.</p></header>
      <div class="columnas">
        <article class="card">
          <h2>Presentar una solicitud</h2>
          <form (ngSubmit)="enviar()">
            <label>Derecho solicitado<select name="tipoDerecho" [(ngModel)]="form.tipoDerecho" required>
              <option value="ACCESO">Acceso</option><option value="RECTIFICACION">Rectificación</option>
              <option value="CANCELACION">Cancelación</option><option value="OPOSICION">Oposición</option>
            </select></label>
            <label>Tipo de documento<input name="titularTipo" [(ngModel)]="form.titularTipo" maxlength="20" required></label>
            <label>Número de documento<input name="titularDocumento" [(ngModel)]="form.titularDocumento" maxlength="20" pattern="[A-Za-z0-9-]{6,20}" required></label>
            <label>Nombre completo<input name="titularNombre" [(ngModel)]="form.titularNombre" maxlength="150" required></label>
            <label>Correo de contacto<input name="correoContacto" type="email" [(ngModel)]="form.correoContacto" maxlength="255"></label>
            <label>Detalle de la solicitud<textarea name="detalleSolicitud" [(ngModel)]="form.detalleSolicitud" maxlength="400" required></textarea></label>
            <button type="submit" [disabled]="enviando()">{{ enviando() ? 'Enviando…' : 'Enviar solicitud' }}</button>
          </form>
          @if (creada(); as s) { <div class="resultado"><strong>Solicitud registrada</strong><p>Guarda este código para consultar su estado:</p><code>{{ s.codigoSeguimiento }}</code><p>Plazo máximo: {{ s.fechaLimiteRespuesta }}</p></div> }
          @if (mensaje()) { <p class="mensaje" role="status">{{ mensaje() }}</p> }
        </article>
        <article class="card">
          <h2>Consultar estado</h2>
          <form (ngSubmit)="consultar()"><label>Código de seguimiento<input name="codigo" [(ngModel)]="codigo" maxlength="40" required></label><button type="submit">Consultar</button></form>
          @if (seguimiento(); as s) { <div class="resultado"><strong>{{ nombreDerecho(s.tipoDerecho) }} · {{ s.estado }}</strong><p>Recibida: {{ s.fechaSolicitud }} · Respuesta hasta: {{ s.fechaLimiteRespuesta }}</p>@if (s.respuesta) { <p>{{ s.respuesta }}</p> }</div> }
        </article>
      </div>
      @if (esGestor) {
        <article class="card gestion"><h2>Solicitudes recibidas</h2>
          @for (s of solicitudes(); track s.id) {
            <div class="solicitud"><div><strong>{{ s.titularNombre }} · {{ nombreDerecho(s.tipoDerecho) }}</strong><p>{{ s.titularTipo }} {{ s.titularDocumento }} · {{ s.fechaLimiteRespuesta }}</p><p>{{ s.detalleSolicitud }}</p><small>{{ s.estado }}</small></div>
              @if (s.estado !== 'ATENDIDA' && s.estado !== 'DENEGADA') {
                <div class="tramitar"><select [value]="estadoSeleccionado(s.id)" (change)="cambiarEstado(s.id, $any($event.target).value)"><option value="EN_EVALUACION">En evaluación</option><option value="ATENDIDA">Atendida</option><option value="DENEGADA">Denegada</option></select><textarea [value]="respuestaBorrador(s.id)" (input)="cambiarRespuesta(s.id, $any($event.target).value)" maxlength="500" placeholder="Respuesta al titular" required></textarea><button type="button" (click)="tramitar(s)">Guardar respuesta</button></div>
              }</div>
          } @empty { <p>No hay solicitudes registradas.</p> }
        </article>
      }
    </section>
  `,
  styles: [`
    :host{display:block}.pagina{max-width:1100px;margin:auto}.eyebrow{color:var(--brand,#315efb);font-weight:700;margin-bottom:4px}h1{margin:0 0 8px}.columnas{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px;margin:22px 0}.card{padding:20px;border:1px solid var(--line,#ddd);border-radius:14px;background:var(--surface,#fff)}h2{font-size:1.15rem;margin:0 0 16px}form{display:grid;gap:12px}label{display:grid;gap:5px;font-weight:600}input,select,textarea{font:inherit;padding:9px;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--surface,#fff);color:inherit}textarea{min-height:80px;resize:vertical}button{justify-self:start;border:0;border-radius:8px;padding:10px 14px;background:var(--brand,#315efb);color:#fff;font:inherit;cursor:pointer}button:disabled{opacity:.6}.resultado,.mensaje{margin-top:16px;padding:13px;border-radius:9px;background:var(--subtle,#f1f4f9)}code{overflow-wrap:anywhere}.gestion{margin-bottom:24px}.solicitud{display:grid;grid-template-columns:1fr minmax(220px,320px);gap:18px;padding:16px 0;border-top:1px solid var(--line,#ddd)}.solicitud p{margin:6px 0;overflow-wrap:anywhere}.tramitar{display:grid;gap:9px}@media(max-width:650px){.solicitud{grid-template-columns:1fr}}
  `]
})
export class PrivacidadArco {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  protected readonly esGestor = this.auth.rol() === 'ADMIN' || this.auth.rol() === 'RRHH';
  protected readonly enviando = signal(false);
  protected readonly creada = signal<SeguimientoArco | null>(null);
  protected readonly seguimiento = signal<SeguimientoArco | null>(null);
  protected readonly solicitudes = signal<SolicitudArco[]>([]);
  protected readonly mensaje = signal('');
  protected codigo = '';
  protected form: CrearSolicitudArco = { tipoDerecho: 'ACCESO', titularTipo: 'DNI', titularDocumento: '', titularNombre: '', correoContacto: null, detalleSolicitud: '' };
  private readonly estados = new Map<number, 'EN_EVALUACION' | 'ATENDIDA' | 'DENEGADA'>();
  private readonly respuestas = new Map<number, string>();

  constructor() { if (this.esGestor) this.cargar(); }

  protected enviar(): void {
    this.enviando.set(true); this.mensaje.set(''); this.creada.set(null);
    this.api.privacidad.solicitarArco(this.form).subscribe({
      next: (s) => { this.creada.set(s); this.codigo = s.codigoSeguimiento; this.seguimiento.set(s); this.enviando.set(false); },
      error: (e) => { this.mensaje.set(e?.error?.mensaje ?? e?.error?.message ?? 'No se pudo registrar la solicitud. Revisa los datos.'); this.enviando.set(false); }
    });
  }

  protected consultar(): void {
    this.api.privacidad.seguimientoArco(this.codigo.trim()).subscribe({
      next: (s) => { this.seguimiento.set(s); this.mensaje.set(''); },
      error: () => { this.seguimiento.set(null); this.mensaje.set('No se encontró una solicitud con ese código.'); }
    });
  }

  protected cambiarEstado(id: number, estado: 'EN_EVALUACION' | 'ATENDIDA' | 'DENEGADA'): void { this.estados.set(id, estado); }
  protected estadoSeleccionado(id: number): string { return this.estados.get(id) ?? 'EN_EVALUACION'; }
  protected cambiarRespuesta(id: number, respuesta: string): void { this.respuestas.set(id, respuesta); }
  protected respuestaBorrador(id: number): string { return this.respuestas.get(id) ?? ''; }

  protected tramitar(s: SolicitudArco): void {
    const respuesta = this.respuestaBorrador(s.id).trim();
    if (!respuesta) return;
    this.api.privacidad.tramitarArco(s.id, this.estadoSeleccionado(s.id) as 'EN_EVALUACION' | 'ATENDIDA' | 'DENEGADA', respuesta)
      .subscribe({ next: (actualizada) => this.solicitudes.update((items) => items.map((item) => item.id === actualizada.id ? actualizada : item)) });
  }

  protected nombreDerecho(tipo: TipoDerechoArco): string {
    return ({ ACCESO: 'Acceso', RECTIFICACION: 'Rectificación', CANCELACION: 'Cancelación', OPOSICION: 'Oposición' } as const)[tipo];
  }

  private cargar(): void { this.api.privacidad.solicitudesArco().subscribe({ next: (items) => this.solicitudes.set(items) }); }
}
