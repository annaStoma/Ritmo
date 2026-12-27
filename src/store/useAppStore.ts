import { LocalStorageAdapter } from '../storage/LocalStorageAdapter';
import { createAppStore } from './createAppStore';

/** Единственное место, где выбирается хранилище. */
export const useAppStore = createAppStore(new LocalStorageAdapter());
