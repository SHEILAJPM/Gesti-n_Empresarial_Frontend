import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api/api.service';
import { AlertaAbandono } from '../../core/models';
import { colorAvatar, iniciales } from '../../shared/formato';
import { Icon } from '../../shared/icon';

/* Aviso de posible abandono de trabajo (D.S. 003-97-TR, art. 25 h): más de 3 faltas injustificadas seguidas,
   más de 5 en 30 días o más de 15 en 180 días. El sistema solo avisa: RRHH verifica y decide. */
@Component({
  selector: 'app-alerta-abandono',
  imports: [DatePipe, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (alertas().length) {
      <article class="card entrada abandono">
        <header class="card-cabecera">
          <div>
            <h3><app-icon name="alerta" [size]="17" /> Posible abandono de trabajo</h3>
            <p class="muted">Faltas injustificadas por más de 3 días seguidos, más de 5 en 30 días o más de 15 en 180 días
              (D.S. 003-97-TR, art. 25 h). Verifica si tiene una justificación pendiente antes de iniciar el procedimiento.</p>
          </div>
        </header>
        <ul>
          @for (a of alertas(); track a.trabajadorId) {
            <li>
              <span class="avatar" [style.background]="colorAvatar(a.nombres)">{{ iniciales(a.nombres) }}</span>
              <div class="datos">
                <strong>{{ a.nombres }}</strong> <small class="muted">· {{ a.area || '—' }}</small>
                <span class="causal">{{ a.causal }}</span>
                <small class="muted">Últimas faltas:
                  @for (f of a.ultimasFaltas; track f; let ultimo = $last) { {{ f | date: 'd MMM' }}{{ ultimo ? '' : ',' }} }</small>
              </div>
              <a class="btn btn-sm" [routerLink]="['/personal', a.trabajadorId]">Ver ficha</a>
            </li>
          }
        </ul>
      </article>
    }
  `,
  styles: `
    .abandono { border-color: var(--danger); }
    h3 { display: flex; gap: 8px; align-items: center; margin: 0; color: var(--danger); }
    header p { margin: 4px 0 0; font-size: 13px; }
    ul { list-style: none; margin: 0; padding: 0 20px 14px; }
    li { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; padding: 10px 0;
      border-top: 1px solid var(--border); }
    .datos { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .causal { color: var(--danger); font-size: 13.5px; font-weight: 600; }
  `
})
export class AlertaAbandonoCard {
  protected readonly iniciales = iniciales;
  protected readonly colorAvatar = colorAvatar;
  protected readonly alertas = signal<AlertaAbandono[]>([]);

  constructor() {
    inject(ApiService).verificacion.abandono().subscribe({ next: (l) => this.alertas.set(l), error: () => {} });
  }
}
