import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, children, onClose, wide = false, variant, feedback }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close?.();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`modal ${wide ? 'wide' : ''} ${variant ? `game-modal game-modal--${variant}` : ''}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose?.();
      }}
    >
      <div className="modal-inner">
        <header className="modal-heading">
          <h2 id={titleId}>{title}</h2>
          <button className="icon-button" disabled={!onClose} onClick={onClose} aria-label="닫기">
            <X size={21} />
          </button>
        </header>
        <div className="modal-body" tabIndex={variant ? 0 : undefined}>
          {children}
        </div>
      </div>
      {feedback && <div className="modal-feedback" role="status">{feedback}</div>}
    </dialog>
  );
}
