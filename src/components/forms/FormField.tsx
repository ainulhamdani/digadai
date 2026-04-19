import type { PropsWithChildren, ReactNode } from "react";

interface FormFieldProps extends PropsWithChildren {
  label: string;
  htmlFor?: string;
  aside?: ReactNode;
}

export function FormField({ label, htmlFor, aside, children }: FormFieldProps) {
  return (
    <div className="form-row">
      <label className="form-label" htmlFor={htmlFor}>
        {label}
      </label>
      <div className="form-input">
        {children}
        {aside}
      </div>
    </div>
  );
}
