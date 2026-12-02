import { useSyncExternalStore } from 'react';
import { store } from './syncStore';

export function useSyncStatus() {
  return useSyncExternalStore(store.subscribeStatus, store.getStatus, store.getStatus);
}
