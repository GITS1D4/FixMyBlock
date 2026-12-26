export type Category =
  | "Road"
  | "Garbage"
  | "Water"
  | "Streetlight"
  | "Drainage";

export type IssueStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

export const CATEGORIES: Category[] = [
  "Road",
  "Garbage",
  "Water",
  "Streetlight",
  "Drainage",
];

export const STATUSES: IssueStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED"];

export const HYDERABAD_AREAS: string[] = [
  "Madhapur",
  "Banjara Hills",
  "Kukatpally",
  "Gachibowli",
  "Begumpet",
  "Jubilee Hills",
  "Kondapur",
  "Hitech City",
  "Secunderabad",
  "Ameerpet",
  "Miyapur",
  "LB Nagar",
];

export interface Issue {
  id: number;
  title: string;
  category: Category;
  area: string;
  description: string;
  severity: number;
  status: IssueStatus;
  priority_score: number;
  report_count: number;
  created_at: string;
  updated_at: string;
}

export interface IssueCreatePayload {
  title: string;
  category: Category;
  area: string;
  description: string;
  severity: number;
}

export interface IssueCreateResponse {
  duplicate_detected: boolean;
  message: string;
  issue: Issue;
}

export interface AnalyticsResponse {
  total_issues: number;
  by_status: Record<IssueStatus, number>;
  by_category: Record<Category, number>;
  top_priority_issues: Issue[];
}

export interface IssueFilters {
  status?: IssueStatus | "";
  category?: Category | "";
  area?: string;
}
