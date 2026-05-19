"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface CommonProps {
  icon?: React.ReactNode;
  tint?: string;
  label: string;
  value?: React.ReactNode;
  destructive?: boolean;
  rightSlot?: React.ReactNode;
}

type SettingsItemProps = CommonProps &
  (
    | { href: string; onClick?: never }
    | { href?: never; onClick: () => void }
    | { href?: never; onClick?: never } // static row (e.g. inside a Toggle wrapper)
  );

export function SettingsItem(props: SettingsItemProps) {
  const {
    icon,
    tint = "bg-stone-100 text-stone-600",
    label,
    value,
    destructive,
    rightSlot,
  } = props;

  const inner = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <div
            className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${tint}`}
          >
            {icon}
          </div>
        )}
        <span
          className={`truncate text-sm font-medium ${
            destructive ? "text-red-600" : "text-stone-900"
          }`}
        >
          {label}
        </span>
      </div>
      <div className="flex flex-shrink-0 items-center gap-2 pl-2">
        {value !== undefined && (
          <span className="max-w-[55%] truncate text-right text-xs text-stone-500">
            {value}
          </span>
        )}
        {rightSlot}
        {(props.href || props.onClick) && (
          <ChevronRight size={16} className="text-stone-400" />
        )}
      </div>
    </>
  );

  const className =
    "flex w-full items-center justify-between px-4 py-3.5 text-left transition active:bg-stone-50";

  if (props.href) {
    return (
      <Link href={props.href} className={className}>
        {inner}
      </Link>
    );
  }
  if (props.onClick) {
    return (
      <button type="button" onClick={props.onClick} className={className}>
        {inner}
      </button>
    );
  }
  return <div className={className}>{inner}</div>;
}
