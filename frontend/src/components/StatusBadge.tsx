import type { Category, IssueStatus } from "../types";

const STATUS_STYLES: Record<IssueStatus, { label: string; className: string; dot: string }> = {
  OPEN: {
    label: "Open",
    className: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20",
    dot: "bg-rose-500",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
    dot: "bg-amber-500",
  },
  RESOLVED: {
    label: "Resolved",
    className: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
};

const CATEGORY_STYLES: Record<Category, string> = {
  Road: "bg-slate-100 text-slate-700 border-slate-200",
  Garbage: "bg-lime-50 text-lime-800 border-lime-200",
  Water: "bg-sky-50 text-sky-800 border-sky-200",
  Streetlight: "bg-yellow-50 text-yellow-800 border-yellow-200",
  Drainage: "bg-indigo-50 text-indigo-800 border-indigo-200",
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  const config = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${config.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${CATEGORY_STYLES[category]}`}
    >
      {category}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: number }) {
  const tone =
    severity >= 5
      ? "bg-red-100 text-red-800"
      : severity === 4
      ? "bg-orange-100 text-orange-800"
      : severity === 3
      ? "bg-amber-100 text-amber-800"
      : "bg-slate-100 text-slate-700";

  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${tone}`}>
      Sev {severity}/5
    </span>
  );
}
