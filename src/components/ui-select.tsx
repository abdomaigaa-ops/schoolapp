"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export type UiSelectOption = { value: string; label: string; displayLabel?: string };

type Props = {
  value?: string;
  defaultValue?: string;
  options: UiSelectOption[];
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  /** "pill" : pastille d'en-tête, comme les filtres de l'espace étudiant. */
  variant?: "box" | "pill";
};

/**
 * Liste déroulante unique de l'application : même déclencheur et surtout
 * même cadre de liste que les filtres « Annonces & avis » (panneau blanc,
 * bordures fines, lignes de 44 px, coche sur l'option choisie).
 * Remplace les <select> système dont le menu change selon le navigateur.
 */
export function UiSelect({
  value: valueProp,
  defaultValue,
  options,
  onChange,
  name,
  id,
  ariaLabel,
  className = "",
  disabled = false,
  variant = "box",
}: Props) {
  const controlled = valueProp !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? options[0]?.value ?? "");
  const value = controlled ? (valueProp as string) : internal;
  const current = options.find((o) => o.value === value) ?? options[0];

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const selectedIndex = useMemo(
    () => Math.max(0, options.findIndex((o) => o.value === value)),
    [options, value],
  );

  const choisir = useCallback(
    (next: string) => {
      if (!controlled) setInternal(next);
      onChange?.(next);
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    },
    [controlled, onChange],
  );

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.round(Math.min(Math.max(r.width, 190), Math.max(190, vw - 16), 300));
    const alignRight = r.left + r.width / 2 > vw / 2;
    let left = alignRight ? r.right - width : r.left;
    left = Math.max(8, Math.min(left, vw - width - 8));
    const menuH = Math.min(options.length * 44 + 2, 288);
    const spaceBelow = vh - r.bottom - 8;
    const spaceAbove = r.top - 8;
    const up = spaceBelow < menuH && spaceAbove > spaceBelow;
    const maxHeight = Math.max(88, Math.min(288, up ? spaceAbove : spaceBelow));
    if (up) {
      setPos({ bottom: vh - r.top + 6, left, width, maxHeight });
    } else {
      setPos({ top: r.bottom + 6, left, width, maxHeight });
    }
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(selectedIndex);
    const onScroll = () => place();
    const onResize = () => place();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    const raf = requestAnimationFrame(() => listRef.current?.focus({ preventScroll: true }));
    const onDocKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onDocKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("keydown", onDocKey);
    };
  }, [open, selectedIndex, place]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const onListKey = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const last = options.length - 1;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(last, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(last);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const opt = options[activeIndex];
      if (opt) choisir(opt.value);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const chevron = (rotated: boolean, size: number, stroke = "#26313d") => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        transition: "transform 120ms ease",
        transform: rotated ? "rotate(180deg)" : "rotate(0deg)",
      }}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );

  return (
    <>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      {variant === "pill" ? (
        <button
          ref={triggerRef}
          type="button"
          id={id}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label={ariaLabel}
          onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
            }
          }}
          className={`inline-flex min-h-[44px] shrink-0 items-center justify-center disabled:opacity-60 ${className}`}
          style={{ border: 0, background: "transparent", padding: 0, cursor: "pointer" }}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-3 py-1 text-[0.75rem] font-semibold text-[#26313d]">
            {current?.displayLabel ?? current?.label ?? ""}
            {chevron(open, 16)}
          </span>
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          id={id}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label={ariaLabel}
          onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
            }
          }}
          className={`ui-select ui-select-btn w-full ${className}`}
        >
          <span className="min-w-0 flex-1 truncate text-left">{current?.displayLabel ?? current?.label ?? ""}</span>
          {chevron(open, 14)}
        </button>
      )}

      {open &&
        pos &&
        createPortal(
          <>
            <div
              className="fixed inset-0"
              style={{ zIndex: 84 }}
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
              }}
              aria-hidden="true"
            />
            <div
              className="edt-week-menu fixed overflow-hidden rounded-[12px] border border-[#D6DDE6] bg-white shadow-[0_10px_24px_rgba(27,79,143,0.18)]"
              style={{
                zIndex: 85,
                top: pos.top,
                bottom: pos.bottom,
                left: pos.left,
                width: pos.width,
              }}
            >
              <ul
                ref={listRef}
                id={listId}
                role="listbox"
                aria-label={ariaLabel}
                tabIndex={-1}
                onKeyDown={onListKey}
                className="edt-week-menu-list w-full overflow-y-auto outline-none"
                style={{ maxHeight: pos.maxHeight, scrollbarWidth: "none" }}
              >
                {options.map((opt, idx) => {
                  const selected = opt.value === value;
                  const focused = idx === activeIndex;
                  return (
                    <li
                      key={opt.value}
                      data-idx={idx}
                      role="option"
                      aria-selected={selected}
                      onClick={() => choisir(opt.value)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className="grid cursor-pointer grid-cols-[20px_1fr] items-center border-b border-[#EDF1F6] last:border-b-0"
                      style={{
                        height: "44px",
                        padding: "0 14px",
                        backgroundColor: selected || focused ? "#EEF3FA" : "#fff",
                      }}
                    >
                      <span className="flex items-center justify-center text-[#1B4F8F]">
                        {selected ? (
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M4 12.5 L9.5 18 L20 6.5" />
                          </svg>
                        ) : null}
                      </span>
                      <span
                        style={{
                          fontSize: "14px",
                          fontWeight: selected ? 700 : 400,
                          color: "#26313d",
                        }}
                      >
                        {opt.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
