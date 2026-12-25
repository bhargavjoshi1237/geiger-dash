"use client";

import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { Button, Dialog, DialogContent, Input, Label } from "@geiger/ui";
import { updateProjectAction } from "../actions";
import {
  PROJECT_DIALOG_CONTENT_CLASS,
  ProjectDialogFooter,
  ProjectDialogHeader,
  keepOpenWhileSearching,
} from "./dialog-parts";
import { ProductPicker } from "./product-picker";
import { ProjectAvatarField } from "./project-avatar-field";
import { useProductPicker } from "./use-product-picker";

function EditProjectForm({ project, name, organizationId, onClose }) {
  // The project's own products are pre-selected and exempt from the "taken" check.
  const ownProductIds = useMemo(() => project.products.map((p) => p.id), [project.products]);

  const [title, setTitle] = useState(name || "");
  const [submitting, setSubmitting] = useState(false);
  const picker = useProductPicker({ initialSelected: ownProductIds, ownProductIds });

  return (
    <form action={updateProjectAction} onSubmit={() => setSubmitting(true)} className="flex min-h-0 flex-1 flex-col">
      <input type="hidden" name="organization_id" value={organizationId} />
      <input type="hidden" name="plan_id" value={project.planId || ""} />
      <input type="hidden" name="project_id" value={project.projectId || ""} />
      <input type="hidden" name="title" value={title} />
      {picker.selected.map((id) => (
        <input key={id} type="hidden" name="products" value={id} />
      ))}

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div className="space-y-2">
          <Label htmlFor={`edit-title-${project.id}`} className="text-xs font-medium text-muted-foreground">
            Name and logo
          </Label>
          <div className="flex items-center gap-3">
            <ProjectAvatarField
              project={project}
              organizationId={organizationId}
              fallbackLabel={(title || name || "P")[0].toUpperCase()}
            />
            <Input
              id={`edit-title-${project.id}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q3 Marketing"
              className="bg-surface-card"
            />
          </div>
        </div>

        <ProductPicker picker={picker} />
      </div>

      <ProjectDialogFooter note={picker.selected.length === 0 ? "Select at least one product." : null}>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || picker.selected.length === 0}>
          {submitting ? "Saving…" : "Save changes"}
        </Button>
      </ProjectDialogFooter>
    </form>
  );
}

export function EditProjectDialog({ project, name, organizationId, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={PROJECT_DIALOG_CONTENT_CLASS}
        onEscapeKeyDown={keepOpenWhileSearching}
        // Start in the name field; the default target is the logo button.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          document.getElementById(`edit-title-${project.id}`)?.focus();
        }}
      >
        <ProjectDialogHeader icon={Pencil} title="Edit project" />
        {/* Keyed by open state so each open starts from the project's current values. */}
        <EditProjectForm
          key={open ? project.id : undefined}
          project={project}
          name={name}
          organizationId={organizationId}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
