"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { requestPasswordReset } from "./actions";

export function ForgotPasswordForm({ linkExpired = false }) {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(
    linkExpired ? "That reset link was already used or has expired. Request a new one below." : "",
  );
  const [sent, setSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    try {
      const result = await requestPasswordReset(new FormData(e.currentTarget));
      if (result?.ok) setSent(true);
      else setError(result?.error || "Couldn't send that request. Please try again.");
    } catch {
      setError("Couldn't send that request. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="dark flex min-h-screen w-full items-center justify-center bg-black px-4 font-sans text-foreground">
      <div className="w-full max-w-[400px] space-y-6 text-center">
        {sent ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-subtle ring-1 ring-border">
              <MailCheck className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-2xl font-medium tracking-tight text-white">Check your email</h1>
            <p className="text-sm text-muted-foreground">
              If <span className="ph-no-capture break-all text-white">{email}</span> has a Geiger account, a link to choose a new
              password is on its way. Open it in this browser. Nothing after a few minutes? Check your spam folder, then
              try again.
            </p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Use a different email
            </button>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <h1 className="text-2xl font-medium tracking-tight text-white">Reset your password</h1>
              <p className="text-sm text-muted-foreground">
                Enter the email you sign in with and we&apos;ll send a link to choose a new password.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-left">
              {error ? (
                <div role="alert" className="flex items-center gap-2 rounded border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              ) : null}

              <div className="space-y-2">
                <label htmlFor="reset-email" className="ml-1 text-xs font-medium text-muted-foreground">
                  Email
                </label>
                <input
                  id="reset-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Your email address"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm text-muted-foreground transition-colors placeholder:text-text-tertiary focus-visible:border-zinc-600 focus-visible:outline-none focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || !email.trim()}
                className="inline-flex h-10 w-full items-center justify-center whitespace-nowrap rounded-md border border-border bg-surface-subtle px-8 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending...
                  </span>
                ) : (
                  "Send reset link"
                )}
              </button>
            </form>
          </>
        )}

        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
