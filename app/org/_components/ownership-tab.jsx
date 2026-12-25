'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRightLeft, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@geiger/ui'
import { organizationDisplayName } from '@/lib/org/roles'
import { deleteOrganizationAction, listOrgMembersAction, transferOwnershipAction } from '../actions'
import { SettingsSection } from './settings-section'

const DIALOG_CLASS = 'geiger-flow-palette max-w-md border-border bg-background text-foreground'

function memberName(member) {
  return member.name || member.email || 'Unknown user'
}

// Owner-only: hand the organization to a member, or delete it once it holds no projects.
export function OwnershipTab({ organization, userId, planName = '', onDone }) {
  const router = useRouter()
  const [members, setMembers] = useState(null)
  const [target, setTarget] = useState('')
  const [transferOpen, setTransferOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [typedName, setTypedName] = useState('')
  const [pending, setPending] = useState(false)

  const orgName = organizationDisplayName(organization.name)

  useEffect(() => {
    let active = true
    listOrgMembersAction(organization.id).then((result) => {
      if (!active) return
      if (!result?.ok) toast.error(result?.error || 'Could not load the members.')
      setMembers((result?.members || []).filter((member) => member.userId !== userId))
    })
    return () => {
      active = false
    }
  }, [organization.id, userId])

  const nextOwner = members?.find((member) => member.userId === target)

  async function handleTransfer() {
    if (!nextOwner) return
    setPending(true)
    const result = await transferOwnershipAction({ organizationId: organization.id, userId: nextOwner.userId })
    setPending(false)
    if (!result?.ok) {
      toast.error(result?.error || 'Could not transfer the organization.')
      return
    }
    toast.success(`${memberName(nextOwner)} now owns ${orgName}.`, { description: 'You are now an Admin.' })
    setTransferOpen(false)
    onDone()
    router.refresh()
  }

  async function handleDelete(event) {
    event.preventDefault()
    setPending(true)
    const result = await deleteOrganizationAction({ organizationId: organization.id, name: typedName })
    setPending(false)
    if (!result?.ok) {
      toast.error(result?.error || 'Could not delete the organization.')
      return
    }
    toast.success(`${orgName} was deleted.`)
    setDeleteOpen(false)
    onDone()
    router.refresh()
  }

  return (
    <div className="divide-y divide-border">
      <SettingsSection
        title="Transfer ownership"
        description="The new owner controls settings, billing and members. You stay in the organization as an Admin."
      >
        {members === null ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading members…
          </div>
        ) : members.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nobody else is in this organization yet. Invite someone from Members first.
          </p>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger aria-label="New owner" className="w-full flex-1 bg-surface-subtle">
                <SelectValue placeholder="Choose a member" />
              </SelectTrigger>
              <SelectContent>
                {members.map((member) => (
                  <SelectItem key={member.userId} value={member.userId}>
                    {memberName(member)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" disabled={!nextOwner} onClick={() => setTransferOpen(true)}>
              <ArrowRightLeft className="size-4" />
              Transfer
            </Button>
          </div>
        )}
      </SettingsSection>

      <SettingsSection
        title="Delete organization"
        description="Delete every project first. Members lose access and pending invites stop working."
        aside={
          <Button type="button" variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" />
            Delete
          </Button>
        }
      />

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className={DIALOG_CLASS}>
          <DialogHeader>
            <DialogTitle>Transfer ownership?</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">{nextOwner ? memberName(nextOwner) : ''}</span> will own{' '}
              {orgName}. Only they can transfer it back to you.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTransferOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleTransfer} disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowRightLeft className="size-4" />}
              Transfer ownership
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open)
          if (!open) setTypedName('')
        }}
      >
        <DialogContent className={DIALOG_CLASS}>
          <form onSubmit={handleDelete} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Delete {orgName}?</DialogTitle>
              <DialogDescription>
                {planName
                  ? `Its ${planName} plan ends too, and the rest of the period isn't refunded automatically. `
                  : ''}
                You can&rsquo;t undo this yourself.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor={`delete-name-${organization.id}`}>
                <span>
                  Type <span className="font-semibold">{orgName}</span> to confirm
                </span>
              </Label>
              <Input
                id={`delete-name-${organization.id}`}
                value={typedName}
                onChange={(event) => setTypedName(event.target.value)}
                autoComplete="off"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={pending || typedName.trim() !== orgName}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                Delete organization
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
