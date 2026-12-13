import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type SymbolName } from "./Icon";

type MenuProps = {
  label: string;
  icon: SymbolName;
  align?: "left" | "right";
  children: ReactNode;
};

export function Menu({ label, icon, align = "left", children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="dropdown"
      ref={root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        title={label}
        aria-label={label}
        aria-expanded={open}
        className="icon"
        onClick={() => setOpen(!open)}
      >
        <Icon name={icon} size={24} />
      </button>
      {open && (
        <div
          className={"menu-list " + align}
          onClick={(e) => {
            if ((e.target as Element).closest("button,a")) setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function Unavailable({
  name,
  icon,
  size = 25,
}: {
  name: string;
  icon: SymbolName;
  size?: number;
}) {
  const label = name + " · Coming soon";
  return (
    <button
      type="button"
      className="icon unavailable"
      disabled
      aria-label={label}
      title={label}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}
