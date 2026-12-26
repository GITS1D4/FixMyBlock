import { FormEvent, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  PlusCircle,
  Search,
  Users,
} from "lucide-react";
import { createIssue } from "../api";
import {
  CATEGORIES,
  HYDERABAD_AREAS,
  type Category,
  type Issue,
  type IssueCreateResponse,
} from "../types";
import { CategoryBadge, SeverityBadge, StatusBadge } from "./StatusBadge";

interface CitizenViewProps {
  issues: Issue[];
  loading: boolean;
  onIssueSubmitted: () => Promise<void>;
}

const SEVERITY_LABELS: Record<number, string> = {
  1: "Low",
  2: "Moderate",
  3: "High",
  4: "Urgent",
  5: "Critical",
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CitizenView({
  issues,
  loading,
  onIssueSubmitted,
}: CitizenViewProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("Road");
  const [area, setArea] = useState("");
  const [severity, setSeverity] = useState<number>(4);
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] =
    useState<IssueCreateResponse | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "ALL">("ALL");

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      if (categoryFilter !== "ALL" && issue.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        issue.title.toLowerCase().includes(q) ||
        issue.area.toLowerCase().includes(q) ||
        issue.description.toLowerCase().includes(q)
      );
    });
  }, [issues, searchQuery, categoryFilter]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmissionResult(null);
    setSubmitting(true);

    try {
      const result = await createIssue({
        title: title.trim(),
        category,
        area: area.trim(),
        severity,
        description: description.trim(),
      });
      setSubmissionResult(result);
      setTitle("");
      setArea("");
      setDescription("");
      setSeverity(4);
      await onIssueSubmitted();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to submit issue."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left column: Issue Report Form */}
      <section className="lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <PlusCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Report a Civic Issue
              </h2>
              <p className="text-sm text-slate-500">
                Duplicate reports in the same area &amp; category are automatically
                merged to boost priority.
              </p>
            </div>
          </div>

          {/* Duplicate Detection Alert Banner */}
          {submissionResult?.duplicate_detected && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-amber-900">
                    Duplicate Issue Detected — Report Merged
                  </p>
                  <p className="text-amber-800">{submissionResult.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 pt-1 text-xs font-medium">
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-900">
                      Issue #{submissionResult.issue.id}:{" "}
                      {submissionResult.issue.title}
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-amber-900 ring-1 ring-amber-300">
                      Reports: {submissionResult.issue.report_count}
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-amber-900 ring-1 ring-amber-300">
                      Priority Score:{" "}
                      {submissionResult.issue.priority_score.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* New Issue Created Banner */}
          {submissionResult && !submissionResult.duplicate_detected && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-emerald-900">
                    Issue #{submissionResult.issue.id} Submitted
                  </p>
                  <p className="text-emerald-800">{submissionResult.message}</p>
                  <p className="text-xs font-medium text-emerald-700">
                    Initial Priority Score:{" "}
                    {submissionResult.issue.priority_score.toFixed(1)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="issue-title"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Issue Title
              </label>
              <input
                id="issue-title"
                type="text"
                required
                minLength={3}
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Deep potholes near HITEC City signal"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="issue-category"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Category
                </label>
                <select
                  id="issue-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="issue-area"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Area / Locality
                </label>
                <input
                  id="issue-area"
                  type="text"
                  list="hyderabad-areas"
                  required
                  minLength={2}
                  maxLength={100}
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g., Madhapur"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <datalist id="hyderabad-areas">
                  {HYDERABAD_AREAS.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700">
                  Severity Level
                </label>
                <span className="text-xs font-semibold text-blue-700">
                  {severity} / 5 — {SEVERITY_LABELS[severity]}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((level) => {
                  const active = severity === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setSeverity(level)}
                      className={`rounded-lg border py-2 text-center text-sm font-semibold transition ${
                        active
                          ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="issue-description"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Description
              </label>
              <textarea
                id="issue-description"
                required
                minLength={5}
                maxLength={1000}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe exact landmarks, safety hazards, or how long the issue has persisted..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting Report..." : "Submit Civic Report"}
            </button>
          </form>
        </div>
      </section>

      {/* Right column: Reported Issues Feed */}
      <section className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Community Issue Feed
              </h2>
              <p className="text-sm text-slate-500">
                Showing {filteredIssues.length} of {issues.length} reported
                issues in Hyderabad
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search area or title..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="mb-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                categoryFilter === "ALL"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All Categories
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  categoryFilter === cat
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading civic issues...
            </div>
          ) : filteredIssues.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
              No reported issues match your current search or filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredIssues.map((issue) => {
                const isHighlighted = submissionResult?.issue.id === issue.id;
                return (
                  <article
                    key={issue.id}
                    className={`rounded-xl border p-4 transition ${
                      isHighlighted
                        ? "border-blue-400 bg-blue-50/40 ring-1 ring-blue-300"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-400">
                            #{issue.id}
                          </span>
                          <h3 className="text-sm font-semibold text-slate-900 sm:text-base">
                            {issue.title}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {issue.area}
                          </span>
                          <span>•</span>
                          <span>Updated {formatDate(issue.updated_at)}</span>
                        </div>
                      </div>
                      <StatusBadge status={issue.status} />
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {issue.description}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <CategoryBadge category={issue.category} />
                        <SeverityBadge severity={issue.severity} />
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          <Users className="h-3 w-3 text-slate-500" />
                          {issue.report_count}{" "}
                          {issue.report_count === 1 ? "report" : "reports"}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        Priority:{" "}
                        <span className="text-blue-700">
                          {issue.priority_score.toFixed(1)}
                        </span>
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
