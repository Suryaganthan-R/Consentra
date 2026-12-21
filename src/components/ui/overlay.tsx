"use client";

import { DropdownMenu, Popover, Tooltip } from "radix-ui";
import type { ReactNode } from "react";

const surface =
  "z-50 rounded-control border border-line bg-surface text-sm shadow-lg shadow-black/10 data-[state=open]:animate-[rise_160ms_ease-out] data-[state=delayed-open]:animate-[rise_160ms_ease-out]";

export function Hint({
  label,
  shortcut,
  children,
}: {
  label: string;
  shortcut?: string;
  children: ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={8} className={`${surface} px-2.5 py-1.5`}>
          {label}
          {shortcut ? <kbd className="ml-2 font-mono text-xs text-muted">{shortcut}</kbd> : null}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function Menu({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={`${surface} min-w-52 p-1`}>
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export const menuItemClass =
  "flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left data-[highlighted]:bg-raised";
export const MenuItem = DropdownMenu.Item;

export function Panel({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className={`${surface} w-72 p-4`}>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
