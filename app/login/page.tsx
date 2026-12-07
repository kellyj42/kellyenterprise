"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSafeLoginDestination } from "@/lib/login-destination";

type LoadingStage = "verifying" | "dashboard" | null;

function LoadingScreen({ stage }: { stage: Exclude<LoadingStage, null> }) {
  const heading =
    stage === "verifying" ? "Checking your details" : "Opening your dashboard";

  return (
    <div
      className="fixed inset-0 z-50 flex min-h-screen items-center justify-center overflow-hidden bg-[#142B3A] px-5 text-white"
      role="status"
      aria-live="polite"
    >
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-amber-400/10 blur-3xl" />
      <div className="absolute -bottom-40 -right-20 h-[30rem] w-[30rem] rounded-full bg-sky-300/10 blur-3xl" />

      <div className="relative w-full max-w-sm text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400 text-xl font-black tracking-tight text-[#142B3A] shadow-lg shadow-amber-950/20">
          K.E<span className="text-white">.</span>
        </div>

        <div className="relative mx-auto mt-12 flex h-24 w-24 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-white/10" />
          <div className="absolute inset-1 rounded-full border-2 border-transparent border-t-amber-400 motion-safe:animate-spin" />
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
            {stage === "verifying" ? (
              <LockKeyhole className="text-amber-300" size={23} />
            ) : (
              <BarChart3 className="text-amber-300" size={23} />
            )}
          </div>
        </div>

        <p className="mt-8 text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
          {stage === "verifying" ? "Secure sign in" : "Almost there"}
        </p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">{heading}</h1>
        <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-slate-300">
          {stage === "verifying"
            ? "We’re securely connecting you to your business."
            : "Getting your business overview ready for you."}
        </p>

        <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-1/3 rounded-full bg-amber-400 motion-safe:animate-pulse" />
        </div>
        <p className="mt-4 text-xs leading-5 text-slate-400">
          Slow connection? No worries — this can take a little longer. Keep this
          page open while we finish.
        </p>
      </div>
    </div>
  );
}

function LoginQueryError() {
  const searchParams = useSearchParams();
  const errorCode = searchParams.get("error");
  const message =
    errorCode === "invalid"
      ? "Invalid email or password"
      : errorCode === "unavailable"
        ? "Sign in is temporarily unavailable. Please try again."
        : null;

  if (!message) return null;

  return (
    <p
      role="alert"
      className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
    >
      {message}
    </p>
  );
}

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadingStage, setLoadingStage] = useState<LoadingStage>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const hadCredentials =
      url.searchParams.has("email") || url.searchParams.has("password");
    if (hadCredentials) {
      url.searchParams.delete("email");
      url.searchParams.delete("password");
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`
      );
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoadingStage("verifying");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Sign in failed");
        setLoadingStage(null);
        return;
      }

      setLoadingStage("dashboard");
      const destination = new URLSearchParams(window.location.search).get("from");
      router.replace(getSafeLoginDestination(destination));
      router.refresh();
    } catch {
      setError("Network error while signing in. Check your connection and try again.");
      setLoadingStage(null);
    }
  }

  return (
    <>
      {loadingStage && <LoadingScreen stage={loadingStage} />}

      <main className="grid min-h-screen bg-[#FAFAF7] lg:grid-cols-2">
        <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-[#142B3A] px-12 py-10 text-white lg:flex xl:px-16 xl:py-12">
          <div className="absolute -right-36 -top-36 h-[34rem] w-[34rem] rounded-full border border-white/5" />
          <div className="absolute -right-20 -top-20 h-[22rem] w-[22rem] rounded-full border border-white/5" />
          <div className="absolute bottom-28 left-12 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl" />

          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400 text-lg font-black tracking-tight text-[#142B3A]">
              K.E<span className="text-white">.</span>
            </div>
            <div>
              <p className="font-bold tracking-wide">K.E Business</p>
              <p className="text-xs text-slate-400">Management made simple</p>
            </div>
          </div>

          <div className="relative my-16 max-w-xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-300">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              ONE PLACE FOR YOUR WHOLE BUSINESS
            </div>
            <h1 className="text-5xl font-bold leading-[1.12] tracking-tight xl:text-6xl">
              Make room for
              <br />
              <span className="text-amber-400">the good stuff.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-7 text-slate-300">
              Sales, stock, cash and the day-to-day — all moving together, so
              you can focus on what you do best.
            </p>

            <div className="mt-10 grid max-w-md grid-cols-3 gap-3">
              {[
                { label: "Sales", icon: BarChart3 },
                { label: "Inventory", icon: Boxes },
                { label: "Peace of mind", icon: ShieldCheck },
              ].map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-white/10 bg-white/5 p-4"
                >
                  <Icon className="text-amber-300" size={19} />
                  <p className="mt-3 text-xs font-medium text-slate-200">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <p className="relative text-xs text-slate-500">
            A clearer view of your business starts here.
          </p>
        </section>

        <section className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10 lg:px-12 xl:px-20">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-12 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#142B3A] text-sm font-black tracking-tight text-white">
                K.E<span className="text-amber-400">.</span>
              </div>
              <div>
                <p className="font-bold text-slate-900">K.E Business</p>
                <p className="text-xs text-slate-500">Management made simple</p>
              </div>
            </div>

            <div className="mb-8">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-600">
                Welcome back
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Sign in to K.E
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                Your business is right where you left it.
              </p>
            </div>

            <form
              action="/api/auth/login"
              method="post"
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-400 focus:ring-4 focus:ring-amber-400/15"
                  placeholder="owner@ke.local"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-400 focus:ring-4 focus:ring-amber-400/15"
                  placeholder="Enter your password"
                />
              </div>

              <Suspense fallback={null}>
                <LoginQueryError />
              </Suspense>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loadingStage !== null}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3.5 text-sm font-bold text-white shadow-sm shadow-amber-900/10 transition hover:bg-amber-600 focus:outline-none focus:ring-4 focus:ring-amber-400/30 disabled:cursor-wait disabled:opacity-70"
              >
                Sign in to your dashboard
                <ArrowRight size={17} />
              </button>
            </form>

            <div className="mt-8 flex items-start gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200/80">
              <ShieldCheck className="mt-0.5 shrink-0 text-emerald-600" size={18} />
              <p className="text-xs leading-5 text-slate-500">
                Your account is protected with secure sign-in. Only you can
                access your business workspace.
              </p>
            </div>

            <p className="mt-10 text-center text-xs text-slate-400">
              K.E Business Management
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
