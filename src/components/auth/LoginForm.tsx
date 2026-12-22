"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, LogIn } from "lucide-react";

const DEMO_ACCOUNTS = [
  {
    name: "Alice Rivera",
    email: "alice@ajaia.demo",
    password: "password123",
    hint: "Owns 2 docs · Shared on Bob's doc",
  },
  {
    name: "Bob Chen",
    email: "bob@ajaia.demo",
    password: "password123",
    hint: "Owns 1 doc · Shared on Alice's doc",
  },
  {
    name: "Carol Patel",
    email: "carol@ajaia.demo",
    password: "password123",
    hint: "Owns 1 doc · Shared on Bob's doc",
  },
] as const;

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error ?? "Invalid email or password.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleQuickFill(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Ajaia Docs
          </h1>
          <p className="text-sm text-slate-500">
            Sign in to view and collaborate on documents
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alice@ajaia.demo"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in…
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" />
              Sign in
            </>
          )}
        </button>
      </form>

      <div className="mt-7 border-t border-slate-200 pt-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Quick-Fill Demo Accounts
          </span>
          <span className="text-xs text-slate-400">
            Password: <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-600">password123</code>
          </span>
        </div>

        <div className="space-y-2">
          {DEMO_ACCOUNTS.map((account) => {
            const isSelected = email === account.email;
            return (
              <button
                key={account.email}
                type="button"
                onClick={() => handleQuickFill(account.email, account.password)}
                className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition ${
                  isSelected
                    ? "border-indigo-500 bg-indigo-50/60"
                    : "border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-100/70"
                }`}
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {account.name}{" "}
                    <span className="font-normal text-slate-500">
                      ({account.email})
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">{account.hint}</div>
                </div>
                <span className="ml-2 shrink-0 rounded-md bg-white px-2 py-1 text-xs font-medium text-indigo-600 shadow-xs ring-1 ring-slate-200">
                  Fill
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
