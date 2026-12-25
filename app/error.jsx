'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { Button } from '@geiger/ui/button'

// Shown in place of a page that failed to load; the root layout around it stays up.
export default function ErrorScreen({ error, retry }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 text-center text-foreground">
      <div className="flex size-12 items-center justify-center rounded-full border border-border bg-surface-subtle">
        <TriangleAlert className="size-5 text-muted-foreground" />
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">This page didn&apos;t load</h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        Something went wrong on our side. Try again, and if it keeps happening, contact support
        {error?.digest ? ' with the reference below' : ''}.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Button type="button" onClick={() => retry()}>
          <RotateCw className="size-4" />
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/contact/support">Contact support</Link>
        </Button>
      </div>
      {error?.digest ? <p className="mt-6 font-mono text-xs text-muted-foreground">Reference {error.digest}</p> : null}
    </main>
  )
}
