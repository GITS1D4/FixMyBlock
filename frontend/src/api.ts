import type {
  AnalyticsResponse,
  Issue,
  IssueCreatePayload,
  IssueCreateResponse,
  IssueFilters,
  IssueStatus,
} from "./types";

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:8000";

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") {
      return data.detail;
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      return data.detail
        .map((item: { msg?: string }) => item.msg || "Validation error")
        .join("; ");
    }
  } catch {
    // Fallback to HTTP status text
  }
  return `Request failed (${response.status} ${response.statusText})`;
}

export async function fetchIssues(filters: IssueFilters = {}): Promise<Issue[]> {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.area && filters.area.trim()) params.set("area", filters.area.trim());

  const query = params.toString();
  const url = `${API_BASE_URL}/issues${query ? `?${query}` : ""}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function createIssue(
  payload: IssueCreatePayload
): Promise<IssueCreateResponse> {
  const response = await fetch(`${API_BASE_URL}/issues`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function updateIssueStatus(
  id: number,
  status: IssueStatus
): Promise<Issue> {
  const response = await fetch(`${API_BASE_URL}/issues/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function fetchAnalytics(): Promise<AnalyticsResponse> {
  const response = await fetch(`${API_BASE_URL}/analytics`);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}
