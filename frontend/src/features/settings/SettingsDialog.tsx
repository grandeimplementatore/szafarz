import type { ReactNode } from 'react';
import { useRef } from 'react';
import type { Message } from '../../api/types';
import { FormDialog } from '../../components/ui/Dialog';

interface SettingsDialogProps {
  title: string;
  /** Usuwanie: czerwony przycisk z nazwą operacji zamiast „Zapisz”. */
  deleteLabel?: string;
  submit: () => Promise<Message>;
  /** Dostaje komunikat z serwera do pokazania po zapisie. */
  onChanged: (message: string) => void;
  onClose: () => void;
  children: ReactNode;
}

/** Okno operacji w Ustawieniach: po zapisie zamyka się i przekazuje komunikat serwera. */
export function SettingsDialog({
  title,
  deleteLabel,
  submit,
  onChanged,
  onClose,
  children,
}: SettingsDialogProps) {
  const message = useRef('');
  return (
    <FormDialog
      title={title}
      onClose={onClose}
      {...(deleteLabel === undefined ? {} : { submitLabel: deleteLabel, submitVariant: 'danger' })}
      submit={async () => {
        ({ message: message.current } = await submit());
      }}
      onSaved={() => {
        onClose();
        onChanged(message.current);
      }}
    >
      {children}
    </FormDialog>
  );
}
