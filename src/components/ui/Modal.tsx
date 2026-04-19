import type { PropsWithChildren } from "react";

interface ModalProps extends PropsWithChildren {
  open: boolean;
  title: string;
  onClose: () => void;
  actions?: React.ReactNode;
}

export function Modal({ open, title, onClose, actions, children }: ModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal-card" onClick={event => event.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
        </div>
        <div className="modal-body">{children}</div>
        <div className="modal-actions">
          {actions}
          {!actions && (
            <button className="btn btn-default" type="button" onClick={onClose}>
              Tutup
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
