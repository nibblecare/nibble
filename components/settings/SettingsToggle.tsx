"use client";

export function SettingsToggle({
  icon,
  tint = "bg-stone-100 text-stone-600",
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  icon?: React.ReactNode;
  tint?: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex w-full items-center justify-between px-4 py-3.5 transition ${
        disabled ? "opacity-50" : "active:bg-stone-50"
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <div
            className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${tint}`}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-stone-900">{label}</p>
          {description && (
            <p className="truncate text-xs text-stone-500">{description}</p>
          )}
        </div>
      </div>

      {/* iOS-style switch */}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 flex-shrink-0 rounded-full transition-colors ${
          checked ? "bg-mint-400" : "bg-stone-300"
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </label>
  );
}
