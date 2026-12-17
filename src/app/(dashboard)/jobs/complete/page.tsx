"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CarFront,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Pencil,
  PlusCircle,
  Search,
  Send,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { PlateBadge } from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { useApp, useToast } from "@/components/providers";
import { reputationService } from "@/lib/data-service";
import {
  COMMON_SERVICES,
  type FeedbackRequestStatus,
  type JobWithDetails,
} from "@/lib/types";
import {
  cn,
  copyToClipboard,
  formatRelativeTime,
  normalizePlateNumber,
  plateSearchKey,
} from "@/lib/utils";

type JobsTab = "in_progress" | "completed" | "all";

export default function JobsDeskPage() {
  const {
    session,
    branches,
    activeBranch,
    setBranchId: setGlobalBranchId,
    refreshCounts,
  } = useApp();
  const { toast } = useToast();

  const isHeadOffice = session.role === "head_office";
  const isFrontDesk = session.role === "front_desk";

  // Check-in form state
  const [customerName, setCustomerName] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [serviceDone, setServiceDone] = useState("");
  const [selectedBranchOverride, setSelectedBranchOverride] = useState<string>("br_ikeja");
  const branchId = !isHeadOffice
    ? session.branchId !== "all"
      ? session.branchId
      : "br_ikeja"
    : session.branchId !== "all"
    ? session.branchId
    : selectedBranchOverride;

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [lastCompleted, setLastCompleted] = useState<JobWithDetails | null>(null);

  // Jobs list state
  const [jobs, setJobs] = useState<JobWithDetails[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [activeTab, setActiveTab] = useState<JobsTab>("in_progress");
  const [search, setSearch] = useState("");
  const [requestFilter, setRequestFilter] = useState<"all" | "pending" | "sent">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Inline edit state for in-progress jobs
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPlate, setEditPlate] = useState("");
  const [editService, setEditService] = useState("");

  useEffect(() => {
    let active = true;
    reputationService
      .getRecentJobs(session, { limit: 120 })
      .then((data) => {
        if (active) setJobs(data);
      })
      .catch((err) => {
        if (!active) return;
        toast({
          variant: "error",
          title: "Could not load jobs",
          description: err instanceof Error ? err.message : undefined,
        });
      })
      .finally(() => {
        if (active) setLoadingJobs(false);
      });
    return () => {
      active = false;
    };
  }, [session, toast]);

  const inProgressJobs = useMemo(
    () => jobs.filter((j) => j.jobStatus === "in_progress"),
    [jobs]
  );
  const completedJobs = useMemo(
    () => jobs.filter((j) => j.jobStatus === "completed"),
    [jobs]
  );
  const pendingReqCount = useMemo(
    () => completedJobs.filter((j) => j.feedbackRequestStatus === "pending").length,
    [completedJobs]
  );
  const sentReqCount = useMemo(
    () => completedJobs.filter((j) => j.feedbackRequestStatus === "sent").length,
    [completedJobs]
  );

  const visibleJobs = useMemo(() => {
    const base =
      activeTab === "in_progress"
        ? inProgressJobs
        : activeTab === "completed"
        ? completedJobs
        : jobs;

    const byReq =
      activeTab === "completed" && requestFilter !== "all"
        ? base.filter((j) => j.feedbackRequestStatus === requestFilter)
        : base;

    const q = search.trim().toLowerCase();
    if (!q) return byReq;
    const qPlate = plateSearchKey(q);
    return byReq.filter(
      (j) =>
        j.customerName.toLowerCase().includes(q) ||
        j.customerPhone.toLowerCase().includes(q) ||
        j.plateNumber.toLowerCase().includes(q) ||
        (qPlate.length > 0 && plateSearchKey(j.plateNumber).includes(qPlate)) ||
        j.serviceDone.toLowerCase().includes(q) ||
        j.branchName.toLowerCase().includes(q)
    );
  }, [activeTab, completedJobs, inProgressJobs, jobs, requestFilter, search]);

  const getFeedbackUrl = (token: string) => {
    if (typeof window === "undefined") return `/feedback/${token}`;
    return `${window.location.origin}/feedback/${token}`;
  };

  const handleCopyLink = async (job: JobWithDetails) => {
    if (!job.feedbackToken) return;
    const url = getFeedbackUrl(job.feedbackToken);
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(job.id);
      toast({
        title: "Feedback link copied",
        description: `Share with ${job.customerName} (${job.plateNumber}) via WhatsApp or email.`,
      });
      window.setTimeout(() => setCopiedId((prev) => (prev === job.id ? null : prev)), 2200);
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (customerName.trim().length < 2) {
      setFormError("Please enter the customer's full name.");
      return;
    }
    const cleanPlate = normalizePlateNumber(plateNumber);
    if (cleanPlate.length < 3) {
      setFormError("Please enter the car's plate number (e.g. KJA-482-EP).");
      return;
    }
    if (customerPhone.trim().length < 7) {
      setFormError("Please enter a valid phone number.");
      return;
    }
    if (serviceDone.trim().length < 2) {
      setFormError("Please describe the service / work requested.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await reputationService.createJob(session, {
        customerName: customerName.trim(),
        plateNumber: cleanPlate,
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        serviceDone: serviceDone.trim(),
        branchId,
      });

      setCustomerName("");
      setPlateNumber("");
      setCustomerPhone("");
      setCustomerEmail("");
      setServiceDone("");
      setSearch("");
      setActiveTab("in_progress");
      setRecentlyAddedId(created.id);
      window.setTimeout(
        () => setRecentlyAddedId((prev) => (prev === created.id ? null : prev)),
        6000
      );

      setJobs((prev) => [created, ...prev.filter((j) => j.id !== created.id)]);
      await refreshCounts();

      toast({
        title: "New job recorded (In Progress)",
        description: `${created.plateNumber} · ${created.customerName} checked in at ${created.branchName}.`,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not record new job.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkComplete = async (job: JobWithDetails) => {
    setUpdatingId(job.id);
    try {
      const updated = await reputationService.markJobComplete(session, job.id);
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
      setLastCompleted(updated);
      if (editingId === job.id) setEditingId(null);
      await refreshCounts();
      toast({
        title: "Job marked as complete",
        description: `Feedback link is now ready for ${updated.customerName} (${updated.plateNumber}).`,
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not mark job complete",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const startEditing = (job: JobWithDetails) => {
    setEditingId(job.id);
    setEditPlate(job.plateNumber);
    setEditService(job.serviceDone);
  };

  const handleSaveEdit = async (job: JobWithDetails) => {
    const cleanPlate = normalizePlateNumber(editPlate);
    const cleanService = editService.trim();
    if (cleanPlate.length < 3) {
      toast({ variant: "error", title: "Enter a valid plate number" });
      return;
    }
    if (cleanService.length < 2) {
      toast({ variant: "error", title: "Enter the service description" });
      return;
    }

    setUpdatingId(job.id);
    try {
      const updated = await reputationService.updateJobDetails(session, job.id, {
        plateNumber: cleanPlate,
        serviceDone: cleanService,
      });
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
      setEditingId(null);
      toast({ title: "Job details updated" });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not update job",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleRequestStatus = async (
    job: JobWithDetails,
    nextStatus: FeedbackRequestStatus
  ) => {
    setUpdatingId(job.id);
    try {
      const updated = await reputationService.updateJobRequestStatus(
        session,
        job.id,
        nextStatus
      );
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
      setLastCompleted((prev) => (prev?.id === updated.id ? updated : prev));
      toast({
        title:
          nextStatus === "sent"
            ? "Marked feedback request as sent"
            : "Marked feedback request as pending",
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Update failed",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {isFrontDesk && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <ShieldCheck className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
          <span>
            Front Desk view for <strong>{activeBranch?.name ?? "Ikeja"}</strong>. Record each
            vehicle when it arrives, then click <strong>Mark as Complete</strong> once the work is
            finished. Customer feedback and scores remain private to managers.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Check-In / Record New Job form */}
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-5 flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-blue-600">
                <CarFront className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Record New Job
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Check in a customer&apos;s vehicle when they arrive
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-4">
              <div>
                <label
                  htmlFor="job-customer-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Customer Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="job-customer-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Adesuwa Ogbemudia"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:ring-blue-950"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="job-plate-number"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Car Plate Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="job-plate-number"
                    type="text"
                    required
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    onBlur={() => {
                      if (plateNumber.trim()) {
                        setPlateNumber(normalizePlateNumber(plateNumber));
                      }
                    }}
                    placeholder="KJA-482-EP"
                    maxLength={24}
                    autoCapitalize="characters"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wider text-slate-900 placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:ring-blue-950"
                  />
                </div>

                <div>
                  <label
                    htmlFor="job-customer-phone"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="job-customer-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+234 803 000 0000"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:ring-blue-950"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="job-customer-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Email Address <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="job-customer-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:ring-blue-950"
                />
              </div>

              <div>
                <label
                  htmlFor="job-service-done"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Service / Work Requested <span className="text-rose-500">*</span>
                </label>
                <input
                  id="job-service-done"
                  type="text"
                  list="common-services-list"
                  required
                  value={serviceDone}
                  onChange={(e) => setServiceDone(e.target.value)}
                  placeholder="Select or type the job to be done"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:ring-blue-950"
                />
                <datalist id="common-services-list">
                  {COMMON_SERVICES.map((svc) => (
                    <option key={svc} value={svc} />
                  ))}
                </datalist>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {COMMON_SERVICES.slice(0, 4).map((svc) => (
                    <button
                      key={svc}
                      type="button"
                      onClick={() => setServiceDone(svc)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      {svc.replace(" & Wheel Balancing", "").replace(" & Gas Refill", "")}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="job-branch"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Branch <span className="text-rose-500">*</span>
                </label>
                <select
                  id="job-branch"
                  value={branchId}
                  onChange={(e) => {
                    setSelectedBranchOverride(e.target.value);
                    if (isHeadOffice && session.branchId !== "all") {
                      setGlobalBranchId(e.target.value);
                    }
                  }}
                  disabled={!isHeadOffice}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:disabled:bg-slate-800/70 dark:disabled:text-slate-400"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.address.split(",")[0]}
                    </option>
                  ))}
                </select>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <PlusCircle className="h-4.5 w-4.5" />
                {submitting ? "Recording job..." : "Record New Job"}
              </button>

              <p className="text-center text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
                Saves as <strong>In Progress</strong>. When the vehicle is ready for pickup, click{" "}
                <strong>Mark as Complete</strong> on the job to unlock its feedback link.
              </p>
            </form>
          </div>
        </section>

        {/* Right: Active (In Progress) & Completed Jobs */}
        <section className="space-y-4 lg:col-span-7">
          {/* Newly completed job banner with feedback link */}
          {lastCompleted && lastCompleted.feedbackToken && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-5 shadow-2xs dark:border-emerald-900/70 dark:bg-emerald-950/30">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Job Completed — Feedback Link Ready
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <PlateBadge plateNumber={lastCompleted.plateNumber} />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {lastCompleted.customerName}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      · {lastCompleted.branchName}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {lastCompleted.serviceDone}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={cn(
                      "whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      lastCompleted.feedbackRequestStatus === "sent"
                        ? "bg-emerald-600 text-white"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200"
                    )}
                  >
                    {lastCompleted.feedbackRequestStatus === "sent" ? "Request sent" : "Pending"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLastCompleted(null)}
                    className="rounded-lg p-1 text-emerald-700/70 hover:bg-emerald-100 hover:text-emerald-900 dark:text-emerald-300/70 dark:hover:bg-emerald-900/50"
                    aria-label="Dismiss banner"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200/90 bg-white px-3 py-2 font-mono text-xs text-slate-700 dark:border-emerald-800/70 dark:bg-slate-900 dark:text-slate-200">
                <span className="flex-1 truncate">/feedback/{lastCompleted.feedbackToken}</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLink(lastCompleted)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {copiedId === lastCompleted.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedId === lastCompleted.id ? "Copied" : "Copy feedback link"}
                </button>
                <Link
                  href={`/feedback/${lastCompleted.feedbackToken}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                >
                  Open form
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                {lastCompleted.feedbackRequestStatus === "pending" && (
                  <button
                    type="button"
                    disabled={updatingId === lastCompleted.id}
                    onClick={() => void handleToggleRequestStatus(lastCompleted, "sent")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Mark request sent
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Jobs list card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-100 p-5 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {activeTab === "in_progress"
                      ? "Jobs In Progress"
                      : activeTab === "completed"
                      ? "Completed Jobs"
                      : "All Branch Jobs"}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeBranch ? `${activeBranch.name} branch` : "All Lagos branches"} ·{" "}
                    {inProgressJobs.length} in bay · {pendingReqCount} pending links ·{" "}
                    {sentReqCount} sent
                  </p>
                </div>

                {/* Primary status tabs */}
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {(
                    [
                      { key: "in_progress", label: "In Progress", count: inProgressJobs.length },
                      { key: "completed", label: "Completed", count: completedJobs.length },
                      { key: "all", label: "All", count: jobs.length },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold transition",
                        activeTab === tab.key
                          ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                          : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                      )}
                    >
                      {tab.label}
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums",
                          activeTab === tab.key
                            ? tab.key === "in_progress"
                              ? "bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            : "bg-slate-200/70 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                        )}
                      >
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Search + optional feedback request filter for Completed tab */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search plate number, customer, phone, or service..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-400 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500"
                  />
                </div>

                {activeTab === "completed" && (
                  <div className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                    {(
                      [
                        { key: "all", label: "All links" },
                        { key: "pending", label: "Pending" },
                        { key: "sent", label: "Sent" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setRequestFilter(opt.key)}
                        className={cn(
                          "whitespace-nowrap rounded-lg px-2.5 py-1.5 font-medium transition",
                          requestFilter === opt.key
                            ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                            : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {loadingJobs && jobs.length === 0 ? (
              <div className="space-y-3 p-5 animate-pulse">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
                ))}
              </div>
            ) : visibleJobs.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={activeTab === "in_progress" ? CarFront : Wrench}
                  tone={activeTab === "in_progress" && !search ? "positive" : "neutral"}
                  title={
                    search
                      ? "No jobs match your search"
                      : activeTab === "in_progress"
                      ? "No vehicles currently in the bay"
                      : "No completed jobs match this filter"
                  }
                  description={
                    search
                      ? "Try searching another plate number, customer name, or phone number — or switch tabs."
                      : activeTab === "in_progress"
                      ? "When a customer arrives, record their job using the check-in form on the left."
                      : "Completed jobs will appear here once marked complete from In Progress."
                  }
                  action={
                    search ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setRequestFilter("all");
                        }}
                        className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600"
                      >
                        Clear search
                      </button>
                    ) : undefined
                  }
                  className="border-0 bg-transparent py-10 dark:bg-transparent"
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleJobs.map((job) => {
                  const isActive = job.jobStatus === "in_progress";
                  const isSent = job.feedbackRequestStatus === "sent";
                  const isEditing = editingId === job.id;
                  const isNewlyAdded = recentlyAddedId === job.id;

                  return (
                    <div
                      key={job.id}
                      className={cn(
                        "p-4 transition sm:px-5",
                        isNewlyAdded
                          ? "bg-blue-50/60 dark:bg-blue-950/25"
                          : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                      )}
                    >
                      {isEditing ? (
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <span>Edit Job — {job.customerName}</span>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="text-slate-400 hover:text-slate-600"
                              aria-label="Cancel edit"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                                Plate Number
                              </label>
                              <input
                                type="text"
                                value={editPlate}
                                onChange={(e) => setEditPlate(e.target.value.toUpperCase())}
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider dark:border-slate-700 dark:bg-slate-900"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                                Service / Work Requested
                              </label>
                              <input
                                type="text"
                                list="common-services-list"
                                value={editService}
                                onChange={(e) => setEditService(e.target.value)}
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                              />
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === job.id}
                              onClick={() => void handleSaveEdit(job)}
                              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600"
                            >
                              {updatingId === job.id ? "Saving..." : "Save changes"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <PlateBadge plateNumber={job.plateNumber} />
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                {job.customerName}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                {job.customerPhone}
                              </span>
                              {isHeadOffice && (
                                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {job.branchName}
                                </span>
                              )}
                              {isActive && activeTab === "all" && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                                  <Wrench className="h-2.5 w-2.5" />
                                  In Progress
                                </span>
                              )}
                            </div>

                            <p className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                              {job.serviceDone}
                            </p>

                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                              {isActive ? (
                                <span>
                                  Checked in {formatRelativeTime(job.checkedInAt)}
                                  {job.checkedInBy ? ` · ${job.checkedInBy}` : ""}
                                </span>
                              ) : (
                                <>
                                  <span>
                                    Completed{" "}
                                    {formatRelativeTime(job.completedAt ?? job.checkedInAt)}
                                  </span>
                                  {job.hasSubmittedFeedback && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                      Response received
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          {/* Right actions */}
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {isActive ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditing(job)}
                                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                  title="Edit plate number or service"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  <span className="sm:hidden lg:inline">Edit</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={updatingId === job.id}
                                  onClick={() => void handleMarkComplete(job)}
                                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-60 sm:flex-initial"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {updatingId === job.id ? "Completing..." : "Mark as Complete"}
                                </button>
                              </>
                            ) : (
                              <>
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
                                    isSent
                                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                      : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  )}
                                >
                                  {isSent ? (
                                    <>
                                      <CheckCircle2 className="h-3 w-3" />
                                      Sent
                                    </>
                                  ) : (
                                    <>
                                      <Clock className="h-3 w-3" />
                                      Pending
                                    </>
                                  )}
                                </span>

                                {!job.hasSubmittedFeedback && job.feedbackToken && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void handleCopyLink(job)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                      title="Copy unique feedback link"
                                    >
                                      {copiedId === job.id ? (
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                      ) : (
                                        <Copy className="h-3.5 w-3.5" />
                                      )}
                                      Link
                                    </button>
                                    <Link
                                      href={`/feedback/${job.feedbackToken}`}
                                      target="_blank"
                                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                      title="Preview customer feedback form"
                                      aria-label="Preview customer feedback form"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </Link>
                                  </>
                                )}

                                {!isSent && !job.hasSubmittedFeedback && (
                                  <button
                                    type="button"
                                    disabled={updatingId === job.id}
                                    onClick={() => void handleToggleRequestStatus(job, "sent")}
                                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                                  >
                                    Mark sent
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
