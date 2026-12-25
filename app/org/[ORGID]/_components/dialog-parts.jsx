"use client";

import { DialogFooter, DialogHeader, DialogTitle } from "@geiger/ui";

export const PROJECT_DIALOG_CONTENT_CLASS =
  "geiger-flow-palette flex max-h-[88vh] max-w-xl flex-col gap-0 overflow-hidden border-border bg-surface-subtle p-0 text-foreground";

// Escape in the product search clears the search only; without this the dialog closes and unsaved edits are lost.
export function keepOpenWhileSearching(event) {
  if (event.target instanceof HTMLInputElement && event.target.type === "search") event.preventDefault();
}

// Head section matching the Organization Settings dialog: plain muted icon + title on one line, optional aside before the close button.
export function ProjectDialogHeader({ icon: Icon, title, aside }) {
  return (
    <DialogHeader className="border-b border-border py-4 pl-6 pr-14">
      <div className="flex items-center gap-2">
        <Icon className="size-5 text-muted-foreground" />
        <DialogTitle className="text-base font-medium text-foreground">{title}</DialogTitle>
        {aside ? <span className="ml-auto text-xs tabular-nums text-muted-foreground">{aside}</span> : null}
      </div>
    </DialogHeader>
  );
}

// `note` explains why the primary action is unavailable.
export function ProjectDialogFooter({ note, children }) {
  return (
    <DialogFooter className="flex-row items-center justify-end gap-2 border-t border-border px-6 py-4">
      {note ? <span className="mr-auto text-xs text-muted-foreground">{note}</span> : null}
      {children}
    </DialogFooter>
  );
}
