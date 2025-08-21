import { Component, OnInit, OnDestroy, ChangeDetectorRef, ApplicationRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { dexieDb, DataItem } from '../../services/dexieDb';
import { ConnectivityService } from '../../services/connectivity.service';
import { SyncService } from '../../services/sync.service';

@Component({
  selector: 'app-dexie',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dexie.html',
  styleUrls: ['./dexie.scss'],
})
export class dexie implements OnInit, OnDestroy {
  data: DataItem[] = [];
  isLoading = false;
  isSupported = false;
  isOnline = typeof navigator !== 'undefined' ? !!navigator.onLine : true;

  newItemName = '';
  editingId: number | null = null;
  editName = '';

  pendingCount = 0;

  private connectivitySub?: Subscription;

  constructor(
    private dexieDb: dexieDb,
    private connectivity: ConnectivityService,
    private sync: SyncService,
    private cdr: ChangeDetectorRef,
    private appRef: ApplicationRef
  ) {}

  ngOnInit(): void {
    this.isSupported = this.dexieDb.isSupported;
    this.connectivity.start();

    this.connectivitySub = this.connectivity.online$.subscribe(async (online) => {
      this.isOnline = online;
      await this.loadData();
      await this.updatePendingCount();
      this.forceUpdate();
    });

    this.loadData();
    this.updatePendingCount();
  }

  ngOnDestroy(): void {
    try { this.connectivitySub?.unsubscribe(); } catch {}
    try { this.connectivity.stop(); } catch {}
  }


  async addRecord(): Promise<void> {
    if (!this.newItemName?.trim()) return;
    this.isLoading = true;
    try {
      const item: Omit<DataItem, 'id'> = { name: this.newItemName.trim(), timestamp: new Date().toISOString() };
      const localId = await this.dexieDb.addData(item);
      await this.dexieDb.addPending({ type: 'add', item: { id: localId, ...item } as DataItem });
      this.newItemName = '';
      await this.loadData();
      await this.updatePendingCount();
    } catch (e) {
      console.error('addRecord error', e);
    } finally {
      this.isLoading = false;
      this.forceUpdate();
    }
  }

  startEdit(item: DataItem): void {
    this.editingId = item.id ?? null;
    this.editName = item.name || '';
    this.forceUpdate();
  }

  async saveEdit(): Promise<void> {
    if (this.editingId == null) return;
    const id = this.editingId;
    const changes: Partial<DataItem> = { name: this.editName, timestamp: new Date().toISOString() };
    this.isLoading = true;
    try {
      await this.dexieDb.updateData(id, changes);
      await this.dexieDb.addPending({ type: 'update', item: { id, ...(changes as DataItem) } as DataItem });
      this.editingId = null;
      this.editName = '';
      await this.loadData();
      await this.updatePendingCount();
    } catch (e) {
      console.error('saveEdit error', e);
    } finally {
      this.isLoading = false;
      this.forceUpdate();
    }
  }

  cancelEdit(): void {
    this.editingId = null;
    this.editName = '';
    this.forceUpdate();
  }

  async deleteData(id: number): Promise<void> {
    if (id == null) return;
    this.isLoading = true;
    try {
      await this.dexieDb.deleteData(id);
      await this.dexieDb.addPending({ type: 'delete', item: { id } as DataItem });
      await this.loadData();
      await this.updatePendingCount();
    } catch (e) {
      console.error('deleteData error', e);
    } finally {
      this.isLoading = false;
      this.forceUpdate();
    }
  }

  async syncNow(): Promise<void> {
    if (!this.isOnline) {
      console.warn('Cannot sync: offline');
      return;
    }
    const p = await this.dexieDb.getPending();
    if (!p || p.length === 0) {
      console.info('No pending operations to sync');
      return;
    }

    this.isLoading = true;
    try {
      await this.sync.syncPending();
      if (this.isOnline) {
        const items = await this.sync.fetchFromServer();
        if (items.length) {
          if (this.isSupported) {
            await this.dexieDb.dataStore.clear();
            for (const it of items) {
              await this.dexieDb.addData({ name: it.name, timestamp: it.timestamp });
            }
          }
          this.data = items;
        } else {
          await this.loadData();
        }
      } else {
        await this.loadData();
      }
      await this.updatePendingCount();
    } catch (e) {
      console.error('syncNow error', e);
    } finally {
      this.isLoading = false;
      this.forceUpdate();
    }
  }

  async initBackend(): Promise<void> {
    try {
      await this.sync.ensureBackend();
      await this.loadData();
      await this.updatePendingCount();
    } catch (e) {
      console.error('initBackend failed', e);
    } finally {
      this.forceUpdate();
    }
  }

  async loadData(): Promise<void> {
    if (this.isLoading) return;
    this.isLoading = true;
    try {
      this.data = await this.dexieDb.getData();
    } catch (e) {
      console.error('loadData error', e);
      this.data = [];
    } finally {
      this.isLoading = false;
      this.forceUpdate();
    }
  }

  async sortData(): Promise<void> {
    try {
      this.data = (await this.dexieDb.getData()).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      this.forceUpdate();
    } catch (e) {
      console.error('sortData error', e);
    }
  }

  async searchData(term: string): Promise<void> {
    if (!term) { await this.loadData(); return; }
    try {
      const all = await this.dexieDb.getData();
      this.data = all.filter(i => String(i.name).toLowerCase().includes(term.toLowerCase()));
      this.forceUpdate();
    } catch (e) {
      console.error('searchData error', e);
    }
  }

  private async updatePendingCount(): Promise<void> {
    const p = await this.dexieDb.getPending();
    this.pendingCount = p?.length ?? 0;
    this.forceUpdate();
  }

  async clearLocalDatabase(): Promise<void> {
    if (!confirm('Clear local IndexedDB and pending queue? This cannot be undone.')) return;
    this.isLoading = true;
    try {
      try {
        if (this.isSupported && this.dexieDb.dataStore && typeof this.dexieDb.dataStore.clear === 'function') {
          await this.dexieDb.dataStore.clear();
        } else if ((this.dexieDb as any).dataStore && typeof (this.dexieDb as any).dataStore.clear === 'function') {
          await (this.dexieDb as any).dataStore.clear();
        }
      } catch (e) {
        console.warn('Failed to clear dataStore directly', e);
      }

      try {
        if (typeof (this.dexieDb as any).clearPending === 'function') {
          await (this.dexieDb as any).clearPending();
        } else if ((this.dexieDb as any).queueStore && typeof (this.dexieDb as any).queueStore.clear === 'function') {
          await (this.dexieDb as any).queueStore.clear();
        }
      } catch (e) {
        console.warn('Failed to clear pending queue', e);
      }

      this.data = [];
      this.pendingCount = 0;
    } catch (e) {
      console.error('clearLocalDatabase error', e);
    } finally {
      this.isLoading = false;
      this.forceUpdate();
    }
  }

  private forceUpdate(): void {
    try { this.cdr.detectChanges(); } catch {  }
    try { this.appRef.tick(); } catch {  }
  }
}

