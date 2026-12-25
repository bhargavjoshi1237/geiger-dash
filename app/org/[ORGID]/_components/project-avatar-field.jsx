"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { updateProjectAvatarAction } from "../actions";
import { PROJECT_BADGE_CLASS } from "./constants";

export function ProjectAvatarField({ project, organizationId, fallbackLabel }) {
  const [preview, setPreview] = useState(project.avatarUrl || null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);
  const [, startTransition] = useTransition();

  async function handleChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setUploading(true);
    const fd = new FormData();
    fd.append("project_id", project.projectId || "");
    fd.append("organization_id", organizationId);
    fd.append("avatar", file);
    startTransition(async () => {
      const result = await updateProjectAvatarAction(fd);
      setUploading(false);
      if (result?.ok) {
        setPreview(result.url);
        toast.success("Logo updated");
      } else {
        setPreview(project.avatarUrl || null);
        toast.error(result?.error || "Upload failed");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label="Change project logo"
        title="Change logo (PNG, JPEG or WebP, up to 2 MB)"
        className="group relative flex size-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-border transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn("absolute inset-0 flex items-center justify-center", preview ? "bg-surface-card" : PROJECT_BADGE_CLASS)}>
          {preview ? (
            <Image src={preview} alt="" fill className="object-cover" unoptimized />
          ) : (
            <span className="text-sm font-semibold">{fallbackLabel}</span>
          )}
        </span>
        {uploading ? (
          <span className="absolute inset-0 flex items-center justify-center bg-black/60">
            <Loader2 className="size-4 animate-spin text-white" />
          </span>
        ) : (
          <span className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="size-4 text-white" />
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleChange}
      />
    </>
  );
}
