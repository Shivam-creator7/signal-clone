import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";
export function Dialog({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    const previous = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={drawer ? "drawer" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <header className="flex items-center justify-between mb-4">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Close"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
export function ConfirmDialog({
  title,
  close,
  action,
  children,
}: {
  title: string;
  close: () => void;
  action: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog title={title} close={close}>
      <p className="muted">{children}</p>
      <div className="flex gap-2 mt-6 justify-end">
        <button onClick={close} className="secondary">
          Cancel
        </button>
        <button className="primary danger" onClick={action}>
          {title}
        </button>
      </div>
    </Dialog>
  );
}
