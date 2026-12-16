"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

type OptionItem = {
  value: string;
  label: string;
  disabled: boolean;
  group?: string;
  selected?: boolean;
};
type MenuPosition = { left: number; top: number; width: number; maxHeight: number };

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function collectOptions(children: ReactNode, group?: string, result: OptionItem[] = []) {
  Children.forEach(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; value?: unknown; label?: string; disabled?: boolean; selected?: boolean }>(child)) return;
    if (child.type === Fragment) {
      collectOptions(child.props.children, group, result);
      return;
    }
    if (child.type === "optgroup") {
      const props = child.props as { children?: ReactNode; label?: string; disabled?: boolean };
      collectOptions(props.children, props.disabled ? props.label || group : props.label || group, result);
      return;
    }
    if (child.type === "option") {
      const props = child.props as { children?: ReactNode; value?: unknown; label?: string; disabled?: boolean; selected?: boolean };
      const label = props.label || textOf(props.children);
      result.push({
        value: String(props.value ?? label),
        label,
        disabled: Boolean(props.disabled),
        group,
        selected: Boolean(props.selected),
      });
    }
  });
  return result;
}

type CustomSelectProps = SelectHTMLAttributes<HTMLSelectElement> & { menuFooter?: ReactNode };

export default function CustomSelect({
  children,
  value,
  defaultValue,
  onChange,
  className = "",
  disabled = false,
  required = false,
  name,
  id,
  title,
  style,
  menuFooter,
  ...forwardedProps
}: CustomSelectProps) {
  const options = useMemo(() => collectOptions(children), [children]);
  const initialValue = String(
    defaultValue ?? options.find((option) => option.selected)?.value ?? options[0]?.value ?? "",
  );
  const [internalValue, setInternalValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const [mounted, setMounted] = useState(false);
  const nativeSelectRef = useRef<HTMLSelectElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const componentId = useId().replace(/:/g, "");
  const menuId = `vf-select-${componentId}`;
  const controlled = value !== undefined && value !== null;
  const selectedValue = String(controlled ? value : internalValue);
  const selectedOption = options.find((option) => option.value === selectedValue);
  const searchable = options.length > 8;
  const visibleOptions = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return term ? options.filter((option) => `${option.label} ${option.value} ${option.group || ""}`.toLocaleLowerCase().includes(term)) : options;
  }, [options, query]);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    setQuery("");
    const selectedIndex = Math.max(0, options.findIndex((option) => option.value === selectedValue));
    setFocusedIndex(selectedIndex);
  }, [open, options, selectedValue]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportGap = 12;
    const estimatedHeight = Math.min(320, Math.max(80, options.length * 36 + (searchable ? 56 : 8)));
    const below = window.innerHeight - rect.bottom;
    const above = rect.top;
    const openUp = below < Math.min(estimatedHeight, 240) && above > below;
    const maxHeight = Math.max(80, Math.min(320, (openUp ? above : below) - viewportGap));
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
      top: openUp ? Math.max(viewportGap, rect.top - Math.min(estimatedHeight, maxHeight) - 4) : rect.bottom + 4,
      width: rect.width,
      maxHeight,
    });
  }, [options.length, searchable]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const handleViewportChange = () => updatePosition();
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !position) return;
    if (searchable) searchRef.current?.focus();
    else menuRef.current?.querySelector<HTMLElement>("[role='listbox']")?.focus();
  }, [open, position, searchable]);

  function chooseOption(nextValue: string) {
    const select = nativeSelectRef.current;
    if (!select) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
    setter?.call(select, nextValue);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    if (!controlled) setInternalValue(nextValue);
    setOpen(false);
    setQuery("");
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (!visibleOptions.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setFocusedIndex((current) => {
        const next = event.key === "ArrowDown" ? current + 1 : current - 1;
        return (next + visibleOptions.length) % visibleOptions.length;
      });
    } else if (event.key === "Enter") {
      const option = visibleOptions[focusedIndex];
      if (option && !option.disabled) {
        event.preventDefault();
        chooseOption(option.value);
      }
    }
  }

  useEffect(() => {
    if (!open || !position) return;
    document.getElementById(`${menuId}-option-${focusedIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [focusedIndex, menuId, open, position]);

  const extraTriggerProps: Record<string, unknown> = {};
  Object.entries(forwardedProps).forEach(([key, propValue]) => {
    if (key.startsWith("aria-") || key.startsWith("data-") || key === "title") {
      extraTriggerProps[key] = propValue;
    }
  });

  let previousGroup: string | undefined;
  const menu = open && position && mounted ? createPortal(
    <div
      ref={menuRef}
      id={menuId}
      className="vf-custom-select-menu"
      style={{ left: position.left, top: position.top, width: position.width, maxHeight: position.maxHeight }}
      onKeyDown={handleMenuKeyDown}
    >
      {searchable && (
        <div className="vf-custom-select-search">
          <Search size={15} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setFocusedIndex(0); }}
            placeholder="Search options..."
            aria-label="Search options"
          />
        </div>
      )}
      <div role="listbox" aria-label={title || "Options"} aria-activedescendant={`${menuId}-option-${focusedIndex}`} className="vf-custom-select-options" tabIndex={searchable ? -1 : 0}>
        {visibleOptions.map((option, index) => {
          const showGroup = option.group && option.group !== previousGroup;
          previousGroup = option.group;
          return (
            <Fragment key={`${option.value}-${index}`}>
              {showGroup && <div className="vf-custom-select-group">{option.group}</div>}
              <button
                id={`${menuId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={option.value === selectedValue}
                disabled={option.disabled || disabled}
                tabIndex={-1}
                className={`vf-custom-select-option ${index === focusedIndex ? "is-focused" : ""} ${option.value === selectedValue ? "is-selected" : ""}`}
                onMouseEnter={() => setFocusedIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseOption(option.value)}
              >
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.value === selectedValue && <Check size={15} aria-hidden="true" />}
              </button>
            </Fragment>
          );
        })}
        {!visibleOptions.length && <div className="vf-custom-select-empty">No matching options</div>}
      </div>
      {menuFooter && (
        <div className="vf-custom-select-footer" onClick={() => setOpen(false)}>
          {menuFooter}
        </div>
      )}
    </div>,
    document.body,
  ) : null;

  return (
    <span className="vf-custom-select-wrap">
      <select
        {...forwardedProps}
        ref={nativeSelectRef}
        id={id ? `${id}-native` : undefined}
        name={name}
        value={selectedValue}
        disabled={disabled}
        required={required}
        tabIndex={-1}
        aria-hidden="true"
        className="vf-native-select"
        onInvalid={() => {
          setOpen(true);
          requestAnimationFrame(() => triggerRef.current?.focus());
        }}
        onChange={(event) => {
          if (!controlled) setInternalValue(event.currentTarget.value);
          onChange?.(event);
        }}
      >
        {children}
      </select>
      <button
        {...extraTriggerProps}
        ref={triggerRef}
        id={id}
        type="button"
        title={title}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        aria-required={required || undefined}
        className={`vf-custom-select-trigger ${className}`}
        style={style}
        onClick={() => { if (!disabled) setOpen((current) => !current); }}
        onKeyDown={(event) => {
          if (["ArrowDown", "Enter", " "].includes(event.key)) {
            event.preventDefault();
            setOpen(true);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      >
        <span className="min-w-0 flex-1 truncate">{selectedOption?.label || "Select..."}</span>
        <ChevronDown size={16} className={`vf-custom-select-chevron ${open ? "is-open" : ""}`} aria-hidden="true" />
      </button>
      {menu}
    </span>
  );
}
