import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api/api.service';
import { mensajeDeError } from '../../core/api/errores';
import { ToastService } from '../../core/ui/toast.service';
import { PageHeader } from '../../shared/bloques';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-mfa',
  imports: [PageHeader, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Verificación en dos pasos" descripcion="Protege las cuentas de Administración y Contabilidad con códigos TOTP de una aplicación autenticadora." />
    <section class="panel tarjeta-mfa">
      @if (habilitado()) {
        <div class="aviso exito"><app-icon name="check" /> La verificación en dos pasos está habilitada para tu cuenta.</div>
      } @else if (inscripcion()) {
        <h2>Vincula tu aplicación autenticadora</h2>
        <p>Agrega manualmente esta clave en tu aplicación. No compartas la clave ni la captura.</p>
        <code class="secreto">{{ inscripcion()!.secreto }}</code>
        <p class="muted">URI de configuración (si tu aplicación permite importarla):</p>
        <code class="uri">{{ inscripcion()!.uri }}</code>
        <label class="campo">Código de seis dígitos
          <input class="control" inputmode="numeric" autocomplete="one-time-code" maxlength="6"
            [value]="codigo()" (input)="codigo.set($any($event.target).value)" />
        </label>
        <button class="btn btn-primario" [disabled]="guardando() || !codigoValido()" (click)="confirmar()">
          @if (guardando()) { <span class="spinner"></span> }<app-icon name="check" /> Confirmar y habilitar
        </button>
      } @else {
        <h2>Protege tu cuenta</h2>
        <p>Usa una aplicación autenticadora compatible con TOTP. La clave de configuración aparece una sola vez durante la inscripción.</p>
        <button class="btn btn-primario" [disabled]="guardando()" (click)="iniciar()">
          @if (guardando()) { <span class="spinner"></span> }<app-icon name="escudo" /> Iniciar configuración
        </button>
      }
    </section>
  `,
  styles: [`.tarjeta-mfa{max-width:720px;margin:24px auto;padding:24px}.tarjeta-mfa h2{margin:0 0 12px}.tarjeta-mfa p{line-height:1.6}.secreto,.uri{display:block;padding:12px;border-radius:10px;background:var(--surface-2);overflow-wrap:anywhere;margin:12px 0 20px}.secreto{font-size:1.2rem;letter-spacing:.12em}.campo{display:grid;gap:8px;margin:20px 0;max-width:260px}.aviso.exito{display:flex;gap:8px;align-items:center}`]
})
export class Mfa {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly habilitado = signal(false);
  protected readonly inscripcion = signal<{ secreto: string; uri: string } | null>(null);
  protected readonly codigo = signal('');
  protected readonly codigoValido = computed(() => /^\d{6}$/.test(this.codigo()));
  protected readonly guardando = signal(false);

  constructor() {
    this.api.cuenta.estadoMfa().subscribe({
      next: (estado) => this.habilitado.set(estado.habilitado),
      error: (e) => this.toast.error(mensajeDeError(e))
    });
  }

  protected iniciar(): void {
    this.guardando.set(true);
    this.api.cuenta.iniciarMfa().subscribe({
      next: (datos) => { this.inscripcion.set(datos); this.guardando.set(false); },
      error: (e) => { this.toast.error(mensajeDeError(e)); this.guardando.set(false); }
    });
  }

  protected confirmar(): void {
    if (!/^\d{6}$/.test(this.codigo())) return;
    this.guardando.set(true);
    this.api.cuenta.confirmarMfa(this.codigo()).subscribe({
      next: (r) => { this.habilitado.set(true); this.inscripcion.set(null); this.toast.exito(r.mensaje); this.guardando.set(false); },
      error: (e) => { this.toast.error(mensajeDeError(e)); this.guardando.set(false); }
    });
  }
}
