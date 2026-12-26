import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Filter,
  Flame,
  Layers,
  RotateCcw,
} from "lucide-react";
import { updateIssueStatus } from "../api";
import {
  CATEGORIES,
  STATUSES,
  type AnalyticsResponse,
  type Category,
  type Issue,
  type IssueStatus,
} from "../types";
import { CategoryBadge, SeverityBadge, StatusBadge } from "./StatusBadge";

interface AdminViewProps {
  issues: Issue[];
  analytics: AnalyticsResponse | null;
  loading: boolean;
  onStatusChanged: () => Promise<void>;
}

export function AdminView({
  issues,
  analytics,
  loading,
  onStatusChanged,
}: AdminViewProps) {
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "">("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "">("");
  const [areaFilter, setAreaFilter] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const kpis = useMemo(() => {
    if (analytics) {
      return {
        total: analytics.total_issues,
        open: analytics.by_status.OPEN ?? 0,
        inProgress: analytics.by_status.IN_PROGRESS ?? 0,
        resolved: analytics.by_status.RESOLVED ?? 0,
      };
    }
    return {
      total: issues.length,
      open: issues.filter((i) => i.status === "OPEN").length,
      inProgress: issues.filter((i) => i.status === "IN_PROGRESS").length,
      resolved: issues.filter((i) => i.status === "RESOLVED").length,
    };
  }, [analytics, issues]);

  const filteredAndSortedIssues = useMemo(() => {
    const areaQuery = areaFilter.trim().toLowerCase();
    return issues
      .filter((issue) => {
        if (statusFilter && issue.status !== statusFilter) return false;
        if (categoryFilter && issue.category !== categoryFilter) return false;
        if (areaQuery && !issue.area.toLowerCase().includes(areaQuery)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.priority_score !== a.priority_score) {
          return b.priority_score - a.priority_score;
        }
        return b.report_count - a.report_count;
      });
  }, [issues, statusFilter, categoryFilter, areaFilter]);

  async function handleTransition(issueId: number, nextStatus: IssueStatus) {
    setActionError(null);
    setUpdatingId(issueId);
    try {
      await updateIssueStatus(issueId, nextStatus);
      await onStatusChanged();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update issue status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  function resetFilters() {
    setStatusFilter("");
    setCategoryFilter("");
    setAreaFilter("");
  }

  const hasFilters = Boolean(statusFilter || categoryFilter || areaFilter.trim());

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Issues</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Layers className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            {kpis.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tracked across Hyderabad wards
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Open</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-rose-600">
            {kpis.open}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting dispatch</p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">In Progress</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-amber-600">
            {kpis.inProgress}
          </p>
          <p className="mt-1 text-xs text-slate-500">Field crew assigned</p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Resolved</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-emerald-600">
            {kpis.resolved}
          </p>
          <p className="mt-1 text-xs text-slate-500">Verified completed</p>
        </div>
      </section>

      {/* Category Distribution Bar */}
      {analytics && (
        <section className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Issues by Category
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setCategoryFilter((prev) => (prev === cat ? "" : cat))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    categoryFilter === cat
                      ? "border-blue-600 bg-blue-50 text-blue-800"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{cat}</span>
                  <span className="rounded-full bg-white px-1.5 py-0.2 text-[11px] font-bold text-slate-900 shadow-sm">
                    {analytics.by_category[cat] ?? 0}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Priority Triage Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Flame className="h-5 w-5 text-orange-500" />
                Priority Triage Queue
              </h2>
              <p className="text-sm text-slate-500">
                Sorted by priority score descending (
                <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
                  severity × 2 + reports × 1.5
                </code>
                )
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Filter className="h-3.5 w-3.5" />
                Filters:
              </div>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as IssueStatus | "")
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">All Statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace("_", " ")}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as Category | "")
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <input
                type="text"
                aria-label="Filter by area"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                placeholder="Filter area..."
                className="w-40 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800"
            >
              {actionError}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Issue &amp; Area</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Severity</th>
                <th className="px-5 py-3.5 text-center">Reports</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Workflow Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-slate-500"
                  >
                    Loading triage queue...
                  </td>
                </tr>
              ) : filteredAndSortedIssues.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-slate-500"
                  >
                    No issues match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredAndSortedIssues.map((issue) => {
                  const isBusy = updatingId === issue.id;
                  const scoreTone =
                    issue.priority_score >= 15
                      ? "bg-rose-600 text-white"
                      : issue.priority_score >= 11
                      ? "bg-amber-500 text-white"
                      : "bg-slate-700 text-white";

                  return (
                    <tr
                      key={issue.id}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`inline-flex min-w-[3.25rem] items-center justify-center rounded-lg px-2.5 py-1 text-xs font-bold shadow-sm ${scoreTone}`}
                        >
                          {issue.priority_score.toFixed(1)}
                        </span>
                      </td>

                      <td className="max-w-md px-5 py-4">
                        <div className="font-semibold text-slate-900">
                          <span className="mr-1.5 text-xs font-medium text-slate-400">
                            #{issue.id}
                          </span>
                          {issue.title}
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-blue-700">
                          {issue.area}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {issue.description}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <CategoryBadge category={issue.category} />
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <SeverityBadge severity={issue.severity} />
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-center">
                        <span className="inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-full bg-slate-100 px-2 text-xs font-bold text-slate-800">
                          {issue.report_count}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <StatusBadge status={issue.status} />
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        {issue.status === "OPEN" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(issue.id, "IN_PROGRESS")
                            }
                            className="inline-flex items-center rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isBusy ? "Updating..." : "Mark In Progress"}
                          </button>
                        )}
                        {issue.status === "IN_PROGRESS" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleTransition(issue.id, "RESOLVED")
                            }
                            className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isBusy ? "Updating..." : "Mark Resolved"}
                          </button>
                        )}
                        {issue.status === "RESOLVED" && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" />
                            Completed
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
