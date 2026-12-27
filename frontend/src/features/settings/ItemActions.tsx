import { Pencil, Trash2 } from 'lucide-react';
import { IconButton } from '../../components/ui/Button';

interface ItemActionsProps {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}

/** Przyciski „Zmień” i „Usuń” przy pozycji listy. */
export function ItemActions({ name, onEdit, onDelete }: ItemActionsProps) {
  return (
    <div className="row__actions">
      <IconButton label={`Zmień: ${name}`} variant="quiet" onClick={onEdit}>
        <Pencil aria-hidden />
      </IconButton>
      <IconButton label={`Usuń: ${name}`} variant="quiet" onClick={onDelete}>
        <Trash2 aria-hidden />
      </IconButton>
    </div>
  );
}
