import { createContext, use } from 'react';

export const ToastContext = createContext<(message: string) => void>(() => undefined);

/** Zwraca funkcję pokazującą krótkie potwierdzenie na dole ekranu. */
export const useToast = () => use(ToastContext);
