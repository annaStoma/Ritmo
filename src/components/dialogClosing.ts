import { createContext } from 'react';

/** Сколько окно закрывается, в миллисекундах. */
export const CLOSE_DURATION = 180;

/** true, пока окно закрывается. */
export const DialogClosingContext = createContext(false);
