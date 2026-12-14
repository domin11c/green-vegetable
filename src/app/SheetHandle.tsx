import { useRef, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

type Props = {
  expanded: boolean;
  label: string;
  toggle: () => void;
  children: ReactNode;
};

export function SheetHandle({ expanded, label, toggle, children }: Props) {
  const drag = useRef<{ root: HTMLElement; start: number; time: number } | null>(null);
  const dragged = useRef(false);
  function release(commit: boolean) {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    const { root } = current;
    if (commit) toggle();
    root.removeAttribute("data-dragging");
    root.style.removeProperty("--drag");
  }
  return (
    <button
      className="sheet-handle"
      type="button"
      aria-expanded={expanded}
      aria-label={label}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        const root = e.currentTarget.closest<HTMLElement>(".chat-dialog, main");
        if (!root || root.hasAttribute("data-closing")) return;
        dragged.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { root, start: e.clientY, time: e.timeStamp };
      }}
      onPointerMove={(e) => {
        const current = drag.current;
        if (!e.isPrimary || !current) return;
        const delta = e.clientY - current.start;
        if (!dragged.current && Math.abs(delta) < 5) return;
        dragged.current = true;
        current.root.dataset.dragging = "";
        current.root.style.setProperty("--drag", delta + "px");
      }}
      onPointerUp={(e) => {
        const current = drag.current;
        if (!e.isPrimary || !current) return;
        const distance = (e.clientY - current.start) * (expanded ? 1 : -1);
        const speed = distance / Math.max(1, e.timeStamp - current.time);
        const commit = distance >= 60 || (distance > 24 && speed > 0.45);
        if (commit) dragged.current = true;
        release(commit);
      }}
      onLostPointerCapture={() => release(false)}
      onClick={(e) => {
        if (!dragged.current || e.detail === 0) toggle();
      }}
    >
      <span>{children}</span>
      {expanded ? <ChevronDown /> : <ChevronUp />}
    </button>
  );
}
