import { Children } from "react";

/** Rounded white card container that holds a stack of SettingsItem rows. */
export function SettingsList({
  label,
  children,
  className = "",
}: {
  label?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const items = Children.toArray(children);
  return (
    <section className={className}>
      {label && (
        <p className="mb-2 px-4 text-xs font-semibold uppercase tracking-wide text-stone-500">
          {label}
        </p>
      )}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-100">
        {items.map((child, i) => (
          <div
            key={i}
            className={i < items.length - 1 ? "border-b border-stone-100" : ""}
          >
            {child}
          </div>
        ))}
      </div>
    </section>
  );
}
