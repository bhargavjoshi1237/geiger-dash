"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { setNewPassword } from "./actions";

const INPUT =
  "flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm text-muted-foreground transition-colors placeholder:text-text-tertiary focus-visible:border-zinc-600 focus-visible:outline-none focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50";

export function ResetPasswordForm({ email }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const result = await setNewPassword(password);
      if (result?.ok) {
        setDone(result);
      } else {
        setExpired(Boolean(result?.expired));
        setError(result?.error || "Couldn't save that password. Please try again.");
      }
    } catch {
      setError("Couldn't save that password. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="dark flex min-h-screen w-full items-center justify-center bg-black px-4 font-sans text-foreground">
      <div className="w-full max-w-[400px] space-y-6 text-center">
        {done ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-subtle ring-1 ring-border">
              <CheckCircle2 className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-2xl font-medium tracking-tight text-white">Password changed</h1>
            <p className="text-sm text-muted-foreground">
              {done.othersSignedOut
                ? "You're signed in here with your new password. Every other device was signed out."
                : "You're signed in here with your new password. Other devices couldn't be signed out; you can do that from your profile."}
            </p>
            <Link
              href="/org"
              className="inline-flex h-10 w-full items-center justify-center rounded-md border border-border bg-surface-subtle px-8 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
            >
              Continue
            </Link>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <h1 className="text-2xl font-medium tracking-tight text-white">Choose a new password</h1>
              {email ? <p className="break-all text-sm text-muted-foreground">For {email}</p> : null}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-left">
              {error ? (
                <div role="alert" className="flex items-center gap-2 rounded border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    {error}{" "}
                    {expired ? (
                      <Link href="/forgot-password" className="underline underline-offset-2">
                        Send a new link
                      </Link>
                    ) : null}
                  </span>
                </div>
              ) : null}

              <div className="space-y-2">
                <label htmlFor="new-password" className="ml-1 text-xs font-medium text-muted-foreground">
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={INPUT}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="confirm-password" className="ml-1 text-xs font-medium text-muted-foreground">
                  Type it again
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={INPUT}
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || !password || !confirm}
                className="inline-flex h-10 w-full items-center justify-center whitespace-nowrap rounded-md border border-border bg-surface-subtle px-8 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </span>
                ) : (
                  "Save new password"
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
