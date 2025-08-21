import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { dexieDb, PendingOp, DataItem } from './dexieDb';
import { lastValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SyncService {
  // backend base URL
  private baseUrl = 'http://localhost:4201/api/items';
  private apiRoot = 'http://localhost:4201/api';

  constructor(private http: HttpClient, private db: dexieDb) {}

  async ensureBackend(): Promise<boolean> {
    const healthUrl = `${this.apiRoot}/health`;
    try {
      const res: any = await lastValueFrom(this.http.get(healthUrl));
      const initUrl = `${this.apiRoot}/init`;
      await lastValueFrom(this.http.post(initUrl, {}));
      return !!(res && (res.ok === true || res.status === 200));
    } catch (e) {
      const res: any = await lastValueFrom(this.http.get(healthUrl));
      return !!(!res && (res.status === 500));
    }
  }

  async syncPending(): Promise<void> {
    const backendReady = await this.ensureBackend();
    if (!backendReady) {
      console.warn('Backend not available, skip syncPending');
      return;
    }

    const pending = await this.db.getPending();
    for (const op of pending) {
      try {
        if (op.type === 'add') {
          const payload = { name: op.item.name, timestamp: op.item.timestamp };
          const created = await lastValueFrom(this.http.post<DataItem>(this.baseUrl, payload));
          if (created && created.id) {
            await this.db.replaceLocalWithServer(op.item.id, { ...created, timestamp: created.timestamp });
          }
        } else if (op.type === 'update') {
          if (op.item.id) {
            await lastValueFrom(this.http.put(`${this.baseUrl}/${op.item.id}`, op.item));
            await this.db.updateData(op.item.id, { name: op.item.name, timestamp: op.item.timestamp });
          }
        } else if (op.type === 'delete') {
          if (op.item.id) {
            await lastValueFrom(this.http.delete(`${this.baseUrl}/${op.item.id}`));
            await this.db.deleteData(op.item.id);
          }
        }
        if (op.id) await this.db.removePending(op.id);
      } catch (e) {
        console.error('Sync op failed, will retry later', e);
        return;
      }
    }
  }

  async fetchFromServer(): Promise<DataItem[]> {
    try {
      const res = await lastValueFrom(this.http.get<DataItem[]>(this.baseUrl));
      return res ?? [];
    } catch (e) {
      console.error('fetchFromServer error', e);
      return [];
    }
  }
}
