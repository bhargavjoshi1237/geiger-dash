'use client'

import { useEffect } from 'react'
import { RotateCw } from 'lucide-react'
import { Button } from '@geiger/ui/button'
import './globals.css'

// Replaces the root layout when the layout itself fails, so it brings its own document and styles.
export default function GlobalError({ error, retry }) {
  useEffect(() => {
    console.error(error)
    // The theme provider is gone with the layout; follow the system theme instead.
    document.documentElement.classList.toggle('dark', window.matchMedia('(prefers-color-scheme: dark)').matches)
  }, [error])

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <title>Something went wrong</title>
        <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 text-center text-foreground">
          <h1 className="text-2xl font-semibold tracking-tight">Geiger didn&apos;t load</h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Something went wrong on our side. Try again in a moment.
          </p>
          <Button type="button" className="mt-6" onClick={() => retry()}>
            <RotateCw className="size-4" />
            Try again
          </Button>
          {error?.digest ? <p className="mt-6 font-mono text-xs text-muted-foreground">Reference {error.digest}</p> : null}
        </main>
      </body>
    </html>
  )
}
