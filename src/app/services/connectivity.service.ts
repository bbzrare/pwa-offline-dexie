import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ConnectivityService {
  public online$ = new BehaviorSubject<boolean>(this.getInitialOnline());

  private intervalId?: number;
  private checkUrl = 'http://localhost:4201/api/health';
  private intervalMs = 5000;
  private timeoutMs = 3000;

  start(): void {
    if (this.intervalId) return;
    if (typeof window === 'undefined') return;

    // browser events
    try {
      window.addEventListener('online', this.onOnline);
      window.addEventListener('offline', this.onOffline);
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    } catch {}

    // this.performCheck();
    this.intervalId = window.setInterval(() => this.performCheck(), this.intervalMs);
  }

  stop(): void {
    if (typeof window === 'undefined') return;
    try {
      window.removeEventListener('online', this.onOnline);
      window.removeEventListener('offline', this.onOffline);
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    } catch { }
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  setCheckUrl(url: string): void {
    this.checkUrl = url;
  }

  private getInitialOnline(): boolean {
    return typeof navigator !== 'undefined' ? !!navigator.onLine : true;
  }

  private onOnline = () => {
    this.performCheck();
  };

  private onOffline = () => {
    this.online$.next(false);
  };

  private onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      this.performCheck();
    }
  };

  private async performCheck(): Promise<void> {
    if (typeof fetch === 'undefined' || typeof navigator === 'undefined') {
      this.online$.next(this.getInitialOnline());
      return;
    }

    if (!navigator.onLine) {
      this.online$.next(false);
      return;
    }

    const controller = new AbortController();
    const signal = controller.signal;
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(this.checkUrl + '?_=' + Date.now(), {
        method: 'HEAD',
        cache: 'no-store',
        mode: 'no-cors',
        signal
      });
      clearTimeout(timer);

      const ok = (res && (res.ok || res.type === 'opaque')) || res.status === 204;
      this.online$.next(!!ok);
    } catch (e) {
      clearTimeout(timer);
      this.online$.next(false);
    }
  }
}
