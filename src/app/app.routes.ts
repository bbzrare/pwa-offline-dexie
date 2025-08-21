import { Routes } from '@angular/router';
import { dexie } from './components/dexie/dexie';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dexie',
    pathMatch: 'full', // เส้นทางเริ่มต้น
  },
  {
    path: 'dexie',
    component: dexie, // เส้นทางสำหรับ DexieComponent
  },
];
