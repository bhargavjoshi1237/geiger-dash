"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, FolderPlus } from "lucide-react";
import { Button, Dialog, DialogContent, DialogTrigger, Input, Label } from "@geiger/ui";
import { createProjectAction } from "../actions";
import { DEFAULT_SELECTED_PRODUCT_IDS } from "./constants";
import {
  PROJECT_DIALOG_CONTENT_CLASS,
  ProjectDialogFooter,
  ProjectDialogHeader,
  keepOpenWhileSearching,
} from "./dialog-parts";
import { productLocked, productUsedElsewhere, useEntitlements } from "./entitlements";
import { ProductPicker } from "./product-picker";
import { useProductPicker } from "./use-product-picker";

export function CreateProjectDialog({ organizationId, trigger }) {
  const entitlements = useEntitlements();
  const defaultSelected = useMemo(
    () =>
      DEFAULT_SELECTED_PRODUCT_IDS.filter(
        (id) => !productLocked(entitlements, id) && !productUsedElsewhere(entitlements, id),
      ),
    [entitlements],
  );

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const picker = useProductPicker({ initialSelected: defaultSelected });

  function handleOpenChange(next) {
    setOpen(next);
    if (next) return;
    setStep(0);
    setTitle("");
    setSubmitting(false);
    picker.setSearch("");
    picker.setSelected([...defaultSelected]);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={PROJECT_DIALOG_CONTENT_CLASS} onEscapeKeyDown={keepOpenWhileSearching}>
        <ProjectDialogHeader icon={FolderPlus} title="New project" aside={`Step ${step + 1} of 2`} />

        <form
          action={createProjectAction}
          onSubmit={(e) => {
            if (step === 0) {
              e.preventDefault();
              setStep(1);
              return;
            }
            setSubmitting(true);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <input type="hidden" name="organization_id" value={organizationId} />
          {/* Title lives outside the step-0 markup so it survives the step switch. */}
          <input type="hidden" name="title" value={title} />
          {picker.selected.map((id) => (
            <input key={id} type="hidden" name="products" value={id} />
          ))}

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {step === 0 ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="project-title" className="text-xs font-medium text-muted-foreground">
                    Project name <span className="font-normal">(optional)</span>
                  </Label>
                  <Input
                    id="project-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Q3 Marketing"
                    autoFocus
                    className="bg-surface-card"
                  />
                  <p className="text-xs text-muted-foreground">Leave blank to auto-name it. You can rename it any time.</p>
                </div>
                <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
                  A project sets up a workspace in each product you pick, so your team works from the same context.
                </p>
              </div>
            ) : (
              <ProductPicker picker={picker} />
            )}
          </div>

          <ProjectDialogFooter note={step === 1 && picker.selected.length === 0 ? "Select at least one product." : null}>
            {step === 0 ? (
              <>
                <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
                  Cancel
                </Button>
                {/* Keyed apart: sharing one DOM button turns the Continue click into a submit. */}
                <Button key="continue" type="button" onClick={() => setStep(1)}>
                  Continue
                  <ArrowRight className="size-4" />
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="outline" onClick={() => setStep(0)}>
                  <ArrowLeft className="size-4" />
                  Back
                </Button>
                <Button key="submit" type="submit" disabled={submitting || picker.selected.length === 0}>
                  {submitting ? "Creating…" : "Create project"}
                </Button>
              </>
            )}
          </ProjectDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
