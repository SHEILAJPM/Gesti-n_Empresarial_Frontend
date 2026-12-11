import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { ToastService } from '../core/ui/toast.service';
import { Icon } from './icon';

/* Cámara que lee QR y códigos de barras (cámara trasera del celular). Emite cada código leído una sola vez
   cada 1.5 s (la cámara lo ve muchas veces por segundo). El padre confirma con avisar(ok): borde de color,
   pitido y vibración, para que el almacenero no tenga que mirar la pantalla. */
@Component({
  selector: 'app-escaner-camara',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="video" [class.activo]="activa()" [class.ok]="destello() === 'ok'" [class.error]="destello() === 'error'">
      <video #video playsinline muted></video>
      @if (activa()) {
        <div class="mira"></div>
        <button type="button" class="btn btn-sm cerrar" (click)="detener()">Apagar</button>
      } @else {
        <button type="button" class="btn btn-primario" [disabled]="iniciando()" (click)="iniciar()">
          @if (iniciando()) { <span class="spinner"></span> Abriendo cámara… } @else { <app-icon name="camara" [size]="18" /> Activar cámara }
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .video { position: relative; aspect-ratio: 4 / 3; max-height: 46vh; border-radius: 14px; overflow: hidden; background: #0b1320;
      display: grid; place-items: center; border: 3px solid transparent; transition: border-color .15s; }
    .video.ok { border-color: var(--success, #16a34a); }
    .video.error { border-color: var(--danger); }
    video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: none; }
    .video.activo video { display: block; }
    .mira { position: absolute; inset: 18% 22%; border: 2px dashed rgba(255,255,255,.85); border-radius: 12px; pointer-events: none; }
    .cerrar { position: absolute; top: 8px; right: 8px; }
  `
})
export class EscanerCamara {
  private readonly toast = inject(ToastService);
  /* Enciende la cámara al aparecer */
  readonly autoIniciar = input(true);
  readonly leido = output<string>();

  protected readonly activa = signal(false);
  protected readonly iniciando = signal(false);
  protected readonly destello = signal<'ok' | 'error' | null>(null);
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private lector: { stop(): void } | null = null;
  private ultimo = { codigo: '', hora: 0 };
  private destruido = false;
  private audio: AudioContext | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destruido = true;
      this.detener();
      this.audio?.close().catch(() => undefined);
    });
    afterNextRender(() => {
      if (this.autoIniciar()) this.iniciar();
    });
  }

  async iniciar(): Promise<void> {
    if (this.lector || this.iniciando()) return;
    this.iniciando.set(true);
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const lector = await new BrowserMultiFormatReader().decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } } }, this.video().nativeElement, (r) => {
          if (r) this.recibir(r.getText());
        });
      if (this.destruido) {
        lector.stop();
        return;
      }
      this.lector = lector;
      this.activa.set(true);
    } catch {
      this.toast.error('No se pudo abrir la cámara. Da permiso de cámara al navegador (en el celular la página debe abrirse con https).');
    } finally {
      this.iniciando.set(false);
    }
  }

  detener(): void {
    this.lector?.stop();
    this.lector = null;
    this.activa.set(false);
  }

  /* Borde verde o rojo, pitido y vibración */
  avisar(ok: boolean): void {
    this.destello.set(ok ? 'ok' : 'error');
    setTimeout(() => this.destello.set(null), 600);
    navigator.vibrate?.(ok ? 80 : [200, 80, 200]);
    try {
      this.audio ??= new AudioContext();
      const osc = this.audio.createOscillator();
      const vol = this.audio.createGain();
      osc.frequency.value = ok ? 1200 : 220;
      vol.gain.value = 0.15;
      osc.connect(vol).connect(this.audio.destination);
      osc.start();
      osc.stop(this.audio.currentTime + (ok ? 0.12 : 0.35));
    } catch {
      /* sin audio: queda la vibración y el color */
    }
  }

  private recibir(codigo: string): void {
    const ahora = Date.now();
    if (codigo === this.ultimo.codigo && ahora - this.ultimo.hora < 1500) return;
    this.ultimo = { codigo, hora: ahora };
    this.leido.emit(codigo);
  }
}
