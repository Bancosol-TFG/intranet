import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useState } from "react";
import { cx } from "../utils/cx";
import {
  formatShortDate,
  HOURS,
  isMonthOutOfRange,
  isOutOfRange,
  minutesWithStep,
  monthGrid,
  padTime,
  parseIsoDate,
  parseTypedDate,
  parseTypedTime,
  toIsoDate,
  toTime,
} from "./dateTime";
import { FloatingPanel } from "./floating";
import { FLOATING_PANEL_CLASSES, useDismiss } from "./floatingUtils";
import { INPUT_CLASSES } from "./Form";

const WEEKDAY_LABELS = ["L", "M", "X", "J", "V", "S", "D"];
const MONTHS_IN_YEAR = 12;
const DEFAULT_MINUTE_STEP = 1;
const DAY_CELL_CLASSES =
  "h-8.5 rounded-control text-[13px] text-fg hover:bg-muted disabled:cursor-not-allowed disabled:text-fg-3 disabled:line-through disabled:opacity-45 disabled:hover:bg-transparent";
const SELECTED_CELL_CLASSES = "bg-brand font-semibold text-white hover:bg-brand";
const NAV_BUTTON_CLASSES =
  "grid size-7 place-items-center rounded-control border border-line bg-surface text-fg-2 hover:bg-muted hover:text-fg disabled:cursor-not-allowed disabled:opacity-35";

type Validation = { value?: string; error?: string };

type ManualFieldProps = {
  value: string;
  format: (value: string) => string;
  validate: (text: string) => Validation;
  onCommit: (value: string) => void;
  placeholder: string;
  open: boolean;
  onToggle: () => void;
  icon: LucideIcon;
  toggleLabel: string;
};

function ManualField({
  value,
  format,
  validate,
  onCommit,
  placeholder,
  open,
  onToggle,
  icon: Icon,
  toggleLabel,
}: ManualFieldProps) {
  const [draft, setDraft] = useState(value ? format(value) : "");
  const [error, setError] = useState("");
  const [syncedValue, setSyncedValue] = useState(value);
  if (syncedValue !== value) {
    setSyncedValue(value);
    setDraft(value ? format(value) : "");
    setError("");
  }
  const commitDraft = () => {
    if (!draft.trim()) {
      setError("");
      onCommit("");
      return;
    }
    const result = validate(draft);
    if (result.error || !result.value) {
      setError(result.error ?? "");
      return;
    }
    setError("");
    setDraft(format(result.value));
    onCommit(result.value);
  };
  return (
    <>
      <div
        className={cx(
          INPUT_CLASSES,
          "flex cursor-text items-center gap-1 pr-1 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand-50",
          open && "border-brand ring-3 ring-brand-50",
          error &&
            "border-danger ring-3 ring-danger-bg focus-within:border-danger focus-within:ring-danger-bg",
        )}
      >
        <input
          value={draft}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="h-full min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-fg-3"
          onChange={(event) => {
            setDraft(event.target.value);
            setError("");
          }}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitDraft();
            }
            if (event.key === "ArrowDown" && !open) onToggle();
          }}
        />
        <button
          type="button"
          aria-label={toggleLabel}
          aria-expanded={open}
          onClick={onToggle}
          className={cx(
            "grid size-7 shrink-0 place-items-center rounded-md hover:bg-muted hover:text-brand",
            open ? "bg-muted text-brand" : "text-fg-3",
            error && "text-danger",
          )}
        >
          <Icon size={16} />
        </button>
      </div>
      {error && <span className="mt-1 text-xs text-danger">{error}</span>}
    </>
  );
}

function initialMonth(value: string, min?: string, max?: string) {
  if (value) return parseIsoDate(value);
  const today = toIsoDate(new Date());
  if (min && today < min) return parseIsoDate(min);
  if (max && today > max) return parseIsoDate(max);
  return new Date();
}

type MonthCalendarProps = {
  value: string;
  onSelect: (value: string) => void;
  min?: string;
  max?: string;
};

function MonthCalendar({ value, onSelect, min, max }: MonthCalendarProps) {
  const [visibleMonth, setVisibleMonth] = useState(() => initialMonth(value, min, max));
  const [pickingMonth, setPickingMonth] = useState(false);
  const today = toIsoDate(new Date());
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const shift = (offset: number) =>
    setVisibleMonth(
      pickingMonth ? new Date(year + offset, month, 1) : new Date(year, month + offset, 1),
    );
  const canGoBack = pickingMonth
    ? !(min && `${year - 1}-12-31` < min)
    : !isMonthOutOfRange(year, month - 1, min, max);
  const canGoForward = pickingMonth
    ? !(max && `${year + 1}-01-01` > max)
    : !isMonthOutOfRange(year, month + 1, min, max);
  return (
    <FloatingPanel className={cx(FLOATING_PANEL_CLASSES, "w-70 p-2.5")}>
      <div className="mb-1.5 flex items-center justify-between border-b border-line px-0.5 pt-0.5 pb-2">
        <button
          type="button"
          aria-label="Elegir mes y año"
          onClick={() => setPickingMonth(!pickingMonth)}
          className="inline-flex items-baseline gap-1.5 rounded-control px-2 py-1 hover:bg-muted"
        >
          {!pickingMonth && (
            <span className="text-[15px] font-semibold capitalize">
              {visibleMonth.toLocaleDateString("es-ES", { month: "long" })}
            </span>
          )}
          <span
            className={cx("text-[15px]", pickingMonth ? "font-semibold" : "font-medium text-fg-3")}
          >
            {year}
          </span>
          <ChevronDown
            size={14}
            className={cx(
              "self-center text-fg-3 transition-transform",
              pickingMonth && "rotate-180",
            )}
          />
        </button>
        <div className="flex gap-1">
          <button
            type="button"
            className={NAV_BUTTON_CLASSES}
            aria-label={pickingMonth ? "Año anterior" : "Mes anterior"}
            disabled={!canGoBack}
            onClick={() => shift(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className={NAV_BUTTON_CLASSES}
            aria-label={pickingMonth ? "Año siguiente" : "Mes siguiente"}
            disabled={!canGoForward}
            onClick={() => shift(1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      {pickingMonth ? (
        <div className="grid grid-cols-3 gap-1 py-1">
          {Array.from({ length: MONTHS_IN_YEAR }, (_, monthIndex) => (
            <button
              key={monthIndex}
              type="button"
              disabled={isMonthOutOfRange(year, monthIndex, min, max)}
              onClick={() => {
                setVisibleMonth(new Date(year, monthIndex, 1));
                setPickingMonth(false);
              }}
              className={cx(
                DAY_CELL_CLASSES,
                "h-10 capitalize",
                monthIndex === month && SELECTED_CELL_CLASSES,
              )}
            >
              {new Date(2000, monthIndex, 1)
                .toLocaleDateString("es-ES", { month: "short" })
                .replace(".", "")}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-0.5">
          {WEEKDAY_LABELS.map((weekday) => (
            <span key={weekday} className="py-1 text-center text-[11px] font-semibold text-fg-3">
              {weekday}
            </span>
          ))}
          {monthGrid(visibleMonth).map((day) => {
            const isoDay = toIsoDate(day);
            const disabled = isOutOfRange(isoDay, min, max);
            return (
              <button
                key={isoDay}
                type="button"
                disabled={disabled}
                title={disabled ? "Fuera del rango permitido" : undefined}
                onClick={() => onSelect(isoDay)}
                className={cx(
                  DAY_CELL_CLASSES,
                  day.getMonth() !== month && "text-fg-3",
                  isoDay === today && "font-bold text-brand-600 ring-1 ring-brand-100 ring-inset",
                  isoDay === value && SELECTED_CELL_CLASSES,
                )}
              >
                {day.getDate()}
              </button>
            );
          })}
        </div>
      )}
      <div className="mt-2 flex justify-between border-t border-line pt-2">
        <button
          type="button"
          className="px-1 text-[13px] font-semibold text-brand-600 disabled:opacity-35"
          disabled={isOutOfRange(today, min, max)}
          onClick={() => onSelect(today)}
        >
          Hoy
        </button>
        {value && (
          <button
            type="button"
            className="px-1 text-[13px] font-semibold text-fg-2"
            onClick={() => onSelect("")}
          >
            Borrar
          </button>
        )}
      </div>
    </FloatingPanel>
  );
}

function usePickerState() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  return { open, setOpen, close, ref };
}

type DatePickerProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
};

export function DatePicker({
  value,
  onChange,
  placeholder = "dd/mm/aaaa",
  min,
  max,
}: DatePickerProps) {
  const { ref: pickerRef, ...picker } = usePickerState();
  const validate = (text: string): Validation => {
    const parsed = parseTypedDate(text);
    if (!parsed) return { error: "Formato dd/mm/aaaa" };
    if (isOutOfRange(parsed, min, max))
      return {
        error: `Entre ${formatShortDate(min ?? parsed)} y ${formatShortDate(max ?? parsed)}`,
      };
    return { value: parsed };
  };
  return (
    <div className="relative flex w-full flex-col" ref={pickerRef}>
      <ManualField
        value={value}
        format={formatShortDate}
        validate={validate}
        onCommit={onChange}
        placeholder={placeholder}
        open={picker.open}
        onToggle={() => picker.setOpen(!picker.open)}
        icon={Calendar}
        toggleLabel="Abrir calendario"
      />
      {picker.open && (
        <MonthCalendar
          value={value}
          min={min}
          max={max}
          onSelect={(next) => {
            onChange(next);
            picker.close();
          }}
        />
      )}
    </div>
  );
}

type TimeColumnProps = {
  label: string;
  values: number[];
  selected?: number;
  onPick: (value: number) => void;
};

function TimeColumn({ label, values, selected, onPick }: TimeColumnProps) {
  return (
    <div className="flex min-w-0 flex-col [&+&]:border-l [&+&]:border-line [&+&]:pl-1.5">
      <span className="pt-0.5 pb-1.5 text-center text-[11px] font-semibold tracking-wider text-fg-3 uppercase">
        {label}
      </span>
      <div className="flex max-h-52 flex-col gap-0.5 overflow-y-auto overscroll-contain">
        {values.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onPick(value)}
            ref={(element) => {
              const list = element?.parentElement;
              if (element && list && value === selected)
                list.scrollTop =
                  element.offsetTop -
                  list.offsetTop -
                  list.clientHeight / 2 +
                  element.clientHeight / 2;
            }}
            className={cx(
              "h-8 shrink-0 rounded-control text-[13px] tabular-nums",
              value === selected ? SELECTED_CELL_CLASSES : "text-fg hover:bg-muted",
            )}
          >
            {padTime(value)}
          </button>
        ))}
      </div>
    </div>
  );
}

const identity = (value: string) => value;

type TimePickerProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  minuteStep?: number;
};

export function TimePicker({
  value,
  onChange,
  placeholder = "--:--",
  min,
  max,
  minuteStep = DEFAULT_MINUTE_STEP,
}: TimePickerProps) {
  const { ref: pickerRef, ...picker } = usePickerState();
  const [currentHour, currentMinute] = value
    ? value.split(":").map(Number)
    : [undefined, undefined];
  const minutes = minutesWithStep(minuteStep);
  const firstValidMinute = (hour: number) =>
    minutes.find((minute) => !isOutOfRange(toTime(hour, minute), min, max)) ?? 0;
  const hourAvailable = (hour: number) =>
    minutes.some((minute) => !isOutOfRange(toTime(hour, minute), min, max));
  const minuteAvailable = (minute: number) =>
    currentHour === undefined || !isOutOfRange(toTime(currentHour, minute), min, max);
  const pickHour = (hour: number) => {
    const keptMinute = currentMinute ?? firstValidMinute(hour);
    onChange(
      toTime(
        hour,
        isOutOfRange(toTime(hour, keptMinute), min, max) ? firstValidMinute(hour) : keptMinute,
      ),
    );
  };
  const pickMinute = (minute: number) => {
    onChange(toTime(currentHour ?? 0, minute));
    picker.close();
  };
  const validate = (text: string): Validation => {
    const parsed = parseTypedTime(text);
    if (!parsed) return { error: "Formato hh:mm" };
    if (isOutOfRange(parsed, min, max))
      return { error: `Entre ${min ?? "00:00"} y ${max ?? "23:59"}` };
    return { value: parsed };
  };
  return (
    <div className="relative flex w-full flex-col" ref={pickerRef}>
      <ManualField
        value={value}
        format={identity}
        validate={validate}
        onCommit={onChange}
        placeholder={placeholder}
        open={picker.open}
        onToggle={() => picker.setOpen(!picker.open)}
        icon={Clock}
        toggleLabel="Abrir selector de hora"
      />
      {picker.open && (
        <FloatingPanel className={cx(FLOATING_PANEL_CLASSES, "w-45 p-2")}>
          <div className="grid grid-cols-2 gap-1.5">
            <TimeColumn
              label="Hora"
              values={HOURS.filter(hourAvailable)}
              selected={currentHour}
              onPick={pickHour}
            />
            <TimeColumn
              label="Min"
              values={minutes.filter(minuteAvailable)}
              selected={currentMinute}
              onPick={pickMinute}
            />
          </div>
          {(min || max) && (
            <div className="mt-2 border-t border-line pt-1.5 text-center text-xs text-fg-3">
              Permitido: {min ?? "00:00"} – {max ?? "23:59"}
            </div>
          )}
        </FloatingPanel>
      )}
    </div>
  );
}
