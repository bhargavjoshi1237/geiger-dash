'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Camera, Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@geiger/ui'
import { updateOrganizationAction } from '../actions'
import { DEPLOYMENT_LOCATIONS, getDeploymentLocation } from './deployment-locations'
import { SettingsField, SettingsSection, SettingsSectionFooter } from './settings-section'

function draftFrom(organization) {
  return {
    name: organization.name || '',
    description: organization.description || '',
    country: organization.country || '',
    phone: organization.phone || '',
  }
}

// General settings: the organization's icon and profile. The icon saves on upload, the fields with their own button.
export function GeneralSettingsTab({ organization, avatarSrc, avatarUploading, onAvatarChange }) {
  const router = useRouter()
  const avatarInputRef = useRef(null)
  const [saved, setSaved] = useState(() => draftFrom(organization))
  const [draft, setDraft] = useState(saved)
  const [saving, setSaving] = useState(false)

  const changed = Object.keys(saved).some((key) => draft[key].trim() !== saved[key].trim())
  const set = (key) => (value) => setDraft((current) => ({ ...current, [key]: value }))
  const id = (field) => `settings-${field}-${organization.id}`
  // Organizations from before the location list hold free text, which stays selectable.
  const otherLocation = saved.country && !getDeploymentLocation(saved.country) ? saved.country : ''

  async function handleSave(event) {
    event.preventDefault()
    if (!draft.name.trim()) {
      toast.error('Enter a name for the organization.')
      return
    }
    setSaving(true)
    const result = await updateOrganizationAction({ organizationId: organization.id, ...draft })
    setSaving(false)
    if (!result?.ok) {
      toast.error(result?.error || 'Could not save the organization.')
      return
    }
    const next = draftFrom(result.organization)
    setSaved(next)
    setDraft(next)
    toast.success('Organization updated.')
    router.refresh()
  }

  return (
    <form onSubmit={handleSave}>
      <SettingsSection
        title="Organization profile"
        description="How this workspace appears across the Geiger suite."
        bodyClassName="p-0"
      >
        <div className="flex items-center gap-4 p-4">
          <button
            type="button"
            onClick={() => avatarInputRef.current?.click()}
            disabled={avatarUploading}
            aria-label="Change organization icon"
            className="group/avatar relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-subtle disabled:pointer-events-none"
          >
            {avatarSrc ? (
              <Image src={avatarSrc} alt="" fill className="object-cover" />
            ) : (
              <span className="select-none text-xl font-semibold text-foreground">
                {(organization.name || 'O').slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover/avatar:opacity-100">
              <Camera className="size-5 text-white" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">Organization icon</p>
            <p className="mt-0.5 text-xs text-muted-foreground">PNG, JPG, or WebP · max 2 MB</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={avatarUploading}
            onClick={() => avatarInputRef.current?.click()}
            className="shrink-0 border-border bg-surface-subtle"
          >
            {avatarUploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
            {avatarUploading ? 'Uploading…' : 'Upload'}
          </Button>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={onAvatarChange}
          />
        </div>

        <div className="grid gap-4 border-t border-border p-4 sm:grid-cols-2">
          <SettingsField id={id('name')} label="Name" className="sm:col-span-2">
            <Input
              id={id('name')}
              value={draft.name}
              onChange={(event) => set('name')(event.target.value)}
              maxLength={120}
              required
              className="bg-surface-subtle"
            />
          </SettingsField>
          <SettingsField id={id('description')} label="Description" className="sm:col-span-2">
            <Textarea
              id={id('description')}
              value={draft.description}
              onChange={(event) => set('description')(event.target.value)}
              placeholder="What this organization manages."
              maxLength={1000}
              className="min-h-20 resize-none bg-surface-subtle"
            />
          </SettingsField>
          <SettingsField id={id('location')} label="Location">
            <Select value={draft.country} onValueChange={set('country')}>
              <SelectTrigger id={id('location')} className="w-full bg-surface-subtle">
                <SelectValue placeholder="Choose a location" />
              </SelectTrigger>
              <SelectContent>
                {otherLocation ? <SelectItem value={otherLocation}>{otherLocation}</SelectItem> : null}
                {DEPLOYMENT_LOCATIONS.map((location) => (
                  <SelectItem key={location.value} value={location.value}>
                    <span>{location.flag}</span>
                    <span>{location.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsField>
          <SettingsField id={id('phone')} label="Phone">
            <Input
              id={id('phone')}
              type="tel"
              value={draft.phone}
              onChange={(event) => set('phone')(event.target.value)}
              maxLength={40}
              className="bg-surface-subtle"
            />
          </SettingsField>
        </div>

        <SettingsSectionFooter>
          <Button type="submit" disabled={saving || !changed}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            Save changes
          </Button>
        </SettingsSectionFooter>
      </SettingsSection>
    </form>
  )
}
