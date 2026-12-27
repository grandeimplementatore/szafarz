import { CircleCheck } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { ToastContext } from './toast-context';

const VISIBLE_MS = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  // Obiekt, a nie sam tekst: ponownie pokazany ten sam komunikat odnawia czas wyświetlania.
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const show = useCallback((message: string) => {
    setToast({ message });
  }, []);

  useEffect(() => {
    if (toast === null) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, VISIBLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div role="status">
        {toast !== null && (
          <div className="toast">
            <CircleCheck aria-hidden />
            {toast.message}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
