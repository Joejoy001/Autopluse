"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, MapPin, Moon, Send, Sun, Wrench, AlertCircle } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useApp } from "@/components/providers";
import { DataServiceError, reputationService } from "@/lib/data-service";
import type { PublicFeedbackJob } from "@/lib/types";
import { formatShortDate } from "@/lib/utils";

export default function PublicCustomerFeedbackPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const { theme, toggleTheme } = useApp();

  const [job, setJob] = useState<PublicFeedbackJob | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;

    reputationService
      .getPublicFeedbackJob(token)
      .then((data) => {
        if (!active) return;
        setJob(data);
        if (data.alreadySubmitted) {
          setSubmitted(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof DataServiceError && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(err instanceof Error ? err.message : "Could not load this feedback form.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (message.trim().length < 3) {
      setSubmitError("Please share a few words about your visit before sending.");
      return;
    }

    setSubmitting(true);
    try {
      await reputationService.submitPublicFeedback(token, message.trim());
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unable to submit your feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 px-4 py-6 text-slate-900 sm:py-10 dark:bg-[#0b1120] dark:text-slate-100">
      {/* Subtle top bar */}
      <div className="mx-auto mb-6 flex w-full max-w-xl items-center justify-between">
        <BrandLogo />
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      {/* Main centered feedback card */}
      <main className="mx-auto flex w-full max-w-xl flex-1 items-start sm:items-center">
        <div className="w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30">
          {/* Serene editorial banner */}
          <div className="relative h-36 w-full overflow-hidden bg-slate-900 sm:h-44">
            <Image
              src="/images/lagos-workshop-banner.png"
              alt="AutoPulse Lagos modern car care service bay"
              fill
              priority
              className="object-cover object-center opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
            {job && (
              <div className="absolute bottom-3.5 left-5 right-5 flex flex-wrap items-center gap-2 text-xs text-white/95">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-medium backdrop-blur-md">
                  <MapPin className="h-3 w-3" />
                  AutoPulse {job.branchName}
                </span>
                {job.plateNumber && (
                  <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider backdrop-blur-md">
                    {job.plateNumber}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-medium backdrop-blur-md">
                  <Wrench className="h-3 w-3" />
                  {job.serviceDone}
                </span>
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8">
            {loading ? (
              <div className="space-y-4 py-6 animate-pulse">
                <div className="h-7 w-2/3 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-1/2 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-40 w-full rounded-2xl bg-slate-100 dark:bg-slate-800/70" />
              </div>
            ) : notFound ? (
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
                  This feedback link isn&apos;t valid
                </h1>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  The link may have expired or been mistyped. Please contact the AutoPulse branch
                  where your vehicle was serviced if you&apos;d like a fresh link.
                </p>
              </div>
            ) : loadError ? (
              <div className="py-8 text-center">
                <p className="text-sm text-rose-600 dark:text-rose-400">{loadError}</p>
              </div>
            ) : submitted && job ? (
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  Thank you, {job.customerFirstName}
                </h1>
                <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Your note has been received by our{" "}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {job.branchName}
                  </strong>{" "}
                  team. We read every response carefully so we can keep improving how we care for
                  your car.
                </p>
                <p className="mt-5 text-xs text-slate-400 dark:text-slate-500">
                  You can safely close this page now. Safe drives around Lagos!
                </p>
              </div>
            ) : job ? (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Hi {job.customerFirstName} · Visit on {formatShortDate(job.completedAt)}
                  </p>
                  <label
                    htmlFor="customer-feedback-input"
                    className="mt-1.5 block text-2xl font-semibold tracking-tight text-slate-900 sm:text-[26px] dark:text-white"
                  >
                    How did your visit go?
                  </label>
                  <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                    In your own words — what went well, or what could we have done better?
                  </p>
                </div>

                {/* Single large text box — intentionally NO star rating */}
                <div>
                  <textarea
                    id="customer-feedback-input"
                    rows={7}
                    required
                    autoFocus
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about the service, wait time, team, or anything else on your mind..."
                    className="min-h-[190px] w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-400 focus:bg-white focus:ring-4 focus:ring-slate-200/70 dark:border-slate-700 dark:bg-slate-950/70 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-950 dark:focus:ring-blue-950/70"
                  />
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                    <span>No account required · Goes directly to our team</span>
                    <span className="tabular-nums">{message.length} / 4000</span>
                  </div>
                </div>

                {submitError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || message.trim().length < 3}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? "Sending your feedback..." : "Submit Feedback"}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </main>

      <footer className="mx-auto mt-8 flex w-full max-w-xl items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
        <span>AutoPulse Car Care &amp; Auto Repair · Lagos, Nigeria</span>
        <Link href="/feedback" className="hover:text-slate-600 dark:hover:text-slate-300">
          Staff dashboard →
        </Link>
      </footer>
    </div>
  );
}
