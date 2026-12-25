'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@geiger/ui'
import { organizationDisplayName } from '@/lib/org/roles'
import { leaveOrganizationAction } from '../actions'

export function LeaveOrganizationDialog({ organization, open, onOpenChange }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const orgName = organizationDisplayName(organization.name)

  async function handleLeave() {
    setPending(true)
    const result = await leaveOrganizationAction(organization.id)
    setPending(false)
    if (!result?.ok) {
      toast.error(result?.error || 'Could not leave the organization.')
      return
    }
    toast.success(`You left ${orgName}.`)
    onOpenChange(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="geiger-flow-palette max-w-md border-border bg-background text-foreground">
        <DialogHeader>
          <DialogTitle>Leave {orgName}?</DialogTitle>
          <DialogDescription>
            You&rsquo;ll lose access to its projects. To come back, you&rsquo;ll need a new invite or an approved request.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleLeave} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
            Leave organization
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
