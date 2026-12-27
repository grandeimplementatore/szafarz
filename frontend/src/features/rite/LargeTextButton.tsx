import { ALargeSmall } from 'lucide-react';
import { Button } from '../../components/ui/Button';

/** Przełącznik większego tekstu obrzędu. */
export function LargeTextButton({ large, onToggle }: { large: boolean; onToggle: () => void }) {
  return (
    <Button variant="secondary" onClick={onToggle}>
      <ALargeSmall aria-hidden />
      {large ? 'Zwykły tekst' : 'Większy tekst'}
    </Button>
  );
}
