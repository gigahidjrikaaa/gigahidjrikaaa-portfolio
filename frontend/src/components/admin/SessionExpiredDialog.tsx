"use client";

import { useEffect, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiService } from "@/services/api";

type Waiter = { resolve: () => void; reject: () => void };

const inputClass =
  "h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10";

/**
 * Opens when a request found the session gone. Signing in here resolves the
 * waiting request, which then continues with the new session, so the page and
 * everything typed into it stay exactly as they were.
 */
const SessionExpiredDialog = () => {
  const router = useRouter();
  const [waiters, setWaiters] = useState<Waiter[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = waiters.length > 0;

  useEffect(() => {
    apiService.requestReauth = () =>
      new Promise<void>((resolve, reject) => {
        setWaiters((current) => [...current, { resolve, reject }]);
      });
    return () => {
      apiService.requestReauth = null;
    };
  }, []);

  const finish = (settle: (waiter: Waiter) => void) => {
    setWaiters((current) => {
      current.forEach(settle);
      return [];
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiService.login(username.trim(), password);
      setPassword("");
      finish((waiter) => waiter.resolve());
    } catch {
      setError("That username and password were not accepted. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    try {
      await apiService.logout();
    } catch {
      // Leaving for the sign-in page either way.
    }
    finish((waiter) => waiter.reject());
    router.replace("/admin/login");
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && void signOut()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById("reauth-password")?.focus();
          }}
          className="fixed left-1/2 top-1/2 z-[70] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl outline-none">
          <DialogPrimitive.Title className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <Lock className="h-4 w-4" aria-hidden />
            </span>
            Your session expired
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2 text-sm leading-relaxed text-slate-600">
            Sign in again to continue. This page is untouched, and the save that was interrupted will finish on its
            own.
          </DialogPrimitive.Description>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reauth-username">Username</Label>
              <Input
                id="reauth-username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reauth-password">Password</Label>
              <Input
                id="reauth-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
                className={inputClass}
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm font-medium text-rose-600">
                {error}
              </p>
            ) : null}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" size="sm" onClick={() => void signOut()} disabled={busy}>
                Sign out
              </Button>
              <Button type="submit" size="sm" disabled={busy} className="min-w-[120px]">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? "Signing in..." : "Sign in and continue"}
              </Button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default SessionExpiredDialog;
