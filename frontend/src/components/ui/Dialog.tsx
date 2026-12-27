import { X } from 'lucide-react';
import { type ReactNode, type SyntheticEvent, useEffect, useId, useRef } from 'react';
import { useAction } from '../../hooks/useAction';
import { Button, IconButton } from './Button';
import { Notice } from './Notice';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Okno dialogowe na natywnym <dialog>: przeglądarka sama zatrzymuje w nim fokus i obsługuje Escape.
 * Bez dodatkowej biblioteki, która wymagałaby osłabienia CSP. Jest otwarte, dopóki komponent jest na stronie.
 */
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      // Fokus wraca na przycisk, który otworzył okno.
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog__header">
        <h2 id={titleId} className="dialog__title">
          {title}
        </h2>
        <IconButton label="Zamknij" variant="quiet" onClick={onClose}>
          <X aria-hidden />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}

interface FormDialogProps extends DialogProps {
  submitLabel?: string;
  submitVariant?: 'primary' | 'danger';
  /** Zapis; błąd zostaje w oknie, a po sukcesie wywoływane jest `onSaved` */
  submit: () => Promise<unknown>;
  onSaved: () => void;
}

/** Okno z formularzem: zapis, blokada w trakcie, komunikat błędu i „Anuluj” są wszędzie takie same. */
export function FormDialog(props: FormDialogProps) {
  const {
    title,
    onClose,
    children,
    submitLabel = 'Zapisz',
    submitVariant = 'primary',
    submit,
    onSaved,
  } = props;
  const { busy, error, run } = useAction();

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    void run(submit).then((ok) => {
      if (ok) onSaved();
    });
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="form" autoComplete="off" onSubmit={onSubmit}>
        {children}
        {error !== null && <Notice kind="error">{error}</Notice>}
        <div className="form__actions">
          <Button type="submit" variant={submitVariant} busy={busy}>
            {submitLabel}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Anuluj
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
