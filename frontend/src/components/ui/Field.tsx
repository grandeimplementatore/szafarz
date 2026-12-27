import type { ComponentProps, ReactNode } from 'react';

interface FieldProps {
  label: string;
  wide?: boolean;
}

interface LabelProps extends FieldProps {
  required: boolean | undefined;
  children: ReactNode;
}

/** Etykieta obejmuje pole, więc są powiązane bez identyfikatorów. */
function Label({ label, wide = false, required, children }: LabelProps) {
  return (
    <label className={`field ${wide ? 'form__wide' : ''}`}>
      <span className="field__label">
        {label}
        {required === true && <span aria-hidden> *</span>}
      </span>
      {children}
    </label>
  );
}

export function TextField({ label, wide = false, ...rest }: FieldProps & ComponentProps<'input'>) {
  return (
    <Label label={label} wide={wide} required={rest.required}>
      <input className="field__control" {...rest} />
    </Label>
  );
}

export function TextAreaField({ label, wide = false, ...rest }: FieldProps & ComponentProps<'textarea'>) {
  return (
    <Label label={label} wide={wide} required={rest.required}>
      <textarea className="field__control" {...rest} />
    </Label>
  );
}

export function SelectField({ label, wide = false, ...rest }: FieldProps & ComponentProps<'select'>) {
  return (
    <Label label={label} wide={wide} required={rest.required}>
      <select className="field__control" {...rest} />
    </Label>
  );
}
