import { Injectable } from '@angular/core';
import Dexie, { Table } from 'dexie';
import { timestamp } from 'rxjs';

export interface DataItem {
  id?: number;
  name: string;
  timestamp: string;
}

export type OpType = 'add' | 'update' | 'delete';

export interface PendingOp {
  id?: number;
  type: OpType;
  item: DataItem;
  createdAt: number;
}

@Injectable({ providedIn: 'root' })
export class dexieDb extends Dexie {
  dataStore!: Table<DataItem, number>;
  queueStore!: Table<PendingOp, number>;
  isSupported = typeof indexedDB !== 'undefined' && !!indexedDB;

  private inMemory: DataItem[] = [];
  private inMemoryQueue: PendingOp[] = [];
  private _id = 1;
  private _qId = 1;

  constructor() {
    super('PWAOfflineDB');
    if (this.isSupported) {
      this.version(1).stores({
        dataStore: '++id, name, timestamp',
        queueStore: '++id, type, createdAt'
      });
      this.dataStore = this.table('dataStore');
      this.queueStore = this.table('queueStore');
    } else {
      console.warn('IndexedDB not available — using in-memory fallback for dexieDb');
    }
  }

  async addData(item: Omit<DataItem, 'id'>): Promise<number> {
    const record: DataItem = { ...item, timestamp: timestamp() ? item.timestamp.toString() : String(item.timestamp) };
    if (this.isSupported) {
      return await this.dataStore.add(record as any);
    }
    const id = this._id++;
    this.inMemory.push({ id, ...record });
    return id;
  }

  async updateData(id: number, changes: Partial<DataItem>): Promise<number> {
    if (this.isSupported) {
      return await this.dataStore.update(id, changes as any);
    }
    const idx = this.inMemory.findIndex(x => x.id === id);
    if (idx >= 0) {
      this.inMemory[idx] = { ...this.inMemory[idx], ...changes };
      return 1;
    }
    return 0;
  }

  async deleteData(id: number): Promise<void> {
    if (this.isSupported) {
      await this.dataStore.delete(id);
      return;
    }
    this.inMemory = this.inMemory.filter(i => i.id !== id);
  }

  async getData(): Promise<DataItem[]> {
    if (this.isSupported) {
      return await this.dataStore.toArray();
    }
    return [...this.inMemory];
  }

  async addPending(op: Omit<PendingOp, 'id' | 'createdAt'>): Promise<number> {
    const envelope: PendingOp = { ...op, createdAt: Date.now() };
    if (this.isSupported) {
      return await this.queueStore.add(envelope as any);
    }
    const id = this._qId++;
    this.inMemoryQueue.push({ id, ...envelope });
    return id;
  }

  async getPending(): Promise<PendingOp[]> {
    if (this.isSupported) {
      return await this.queueStore.toArray();
    }
    return [...this.inMemoryQueue];
  }

  async removePending(id: number): Promise<void> {
    if (this.isSupported) {
      await this.queueStore.delete(id);
      return;
    }
    this.inMemoryQueue = this.inMemoryQueue.filter(q => q.id !== id);
  }

  async clearPending(): Promise<void> {
    if (this.isSupported) {
      await this.queueStore.clear();
      return;
    }
    this.inMemoryQueue = [];
  }

  async replaceLocalWithServer(tempId: number | undefined, serverItem: DataItem): Promise<void> {
    if (this.isSupported) {
      if (tempId != null) {
        try {
          await this.dataStore.delete(tempId);
        } catch (e) {  }
      }
      await this.dataStore.put(serverItem as any);
      return;
    }
    if (tempId != null) {
      this.inMemory = this.inMemory.filter(i => i.id !== tempId);
    }
    const id = serverItem.id ?? this._id++;
    this.inMemory.push({ ...serverItem, id });
  }
}
