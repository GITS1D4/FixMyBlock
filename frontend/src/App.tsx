import { useCallback, useEffect, useState } from "react";
import { Building2, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { fetchAnalytics, fetchIssues } from "./api";
import { AdminView } from "./components/AdminView";
import { CitizenView } from "./components/CitizenView";
import type { AnalyticsResponse, Issue } from "./types";

type ActiveView = "citizen" | "admin";

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("citizen");
  const [issues, setIssues] = useState<Issue[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    try {
      const [issueList, analyticsData] = await Promise.all([
        fetchIssues(),
        fetchAnalytics(),
      ]);
      setIssues(issueList);
      setAnalytics(analyticsData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the FixMyBlock API at http://localhost:8000."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(true);
  }, [loadData]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Header & View Switcher */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                FixMyBlock
              </h1>
              <p className="text-xs text-slate-500">
                Civic Issue Intelligence &amp; Resolution Platform · Hyderabad
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Top Toggle between Citizen View and Admin / Authority View */}
            <div
              role="tablist"
              aria-label="Dashboard view selector"
              className="inline-flex rounded-xl bg-slate-100 p-1 ring-1 ring-inset ring-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeView === "citizen"}
                onClick={() => setActiveView("citizen")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                  activeView === "citizen"
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Users className="h-4 w-4" />
                Citizen View
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeView === "admin"}
                onClick={() => setActiveView("admin")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                  activeView === "admin"
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin / Authority View
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadData(false)}
              disabled={refreshing}
              title="Refresh data"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>
      </header>

      {/* Main Dashboard Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>
              <strong>Backend connection issue:</strong> {error}. Make sure the
              FastAPI server is running on{" "}
              <code className="rounded bg-rose-100 px-1 py-0.5 text-xs">
                http://localhost:8000
              </code>
              .
            </span>
            <button
              type="button"
              onClick={() => void loadData(false)}
              className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        )}

        {activeView === "citizen" ? (
          <CitizenView
            issues={issues}
            loading={loading}
            onIssueSubmitted={() => loadData(false)}
          />
        ) : (
          <AdminView
            issues={issues}
            analytics={analytics}
            loading={loading}
            onStatusChanged={() => loadData(false)}
          />
        )}
      </main>
    </div>
  );
}
