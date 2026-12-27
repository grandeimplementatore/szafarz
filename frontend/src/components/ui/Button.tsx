import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Link, type LinkProps } from 'react-router';

type Variant = 'primary' | 'secondary' | 'danger' | 'quiet';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant;
  /** Trwa zapis: przycisk jest zablokowany i pokazuje wskaźnik postępu. */
  busy?: boolean;
}

export function Button({
  variant = 'primary',
  busy = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`button button--${variant} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy}
      {...rest}
    >
      {busy && <LoaderCircle className="spinner" aria-hidden />}
      {children}
    </button>
  );
}

/** Przycisk z samą ikoną; `label` jest nazwą dla czytników ekranu i podpowiedzią. */
export function IconButton({ label, children, ...rest }: ButtonProps & { label: string }) {
  return (
    <Button aria-label={label} title={label} className="button--icon" {...rest}>
      {children}
    </Button>
  );
}

export function ButtonLink({ variant = 'primary', ...rest }: LinkProps & { variant?: Variant }) {
  return <Link className={`button button--${variant}`} {...rest} />;
}
