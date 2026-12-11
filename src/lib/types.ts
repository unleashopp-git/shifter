export type Role = "rep" | "manager" | "admin";
export type Status = "invited" | "active" | "disabled";
export type FridayMode = "none" | "rotation" | "fixed_opener";

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string;
  role: Role;
  status: Status;
  start_date: string | null;
  is_fixed_opener: boolean;
  friday_mode: FridayMode;
  notify_schedule_published: boolean;
  notify_submission_reminder: boolean;
  notify_manager_requests: boolean;
  created_at: string;
};

export type RepDefault = {
  user_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
};

export type ActionState = { ok?: boolean; error?: string; message?: string } | undefined;

export type WeekStatus = "open" | "locked" | "draft" | "approved" | "published";

export type Week = {
  id: string;
  start_date: string;
  status: WeekStatus;
  generated_at: string | null;
  published_at: string | null;
};

export type RequestRow = {
  id: string;
  week_id: string;
  user_id: string;
  date: string;
  kind: "work" | "constraint" | "off" | "friday_request" | "friday_no";
  start_time: string | null;
  end_time: string | null;
  status: "pending" | "approved" | "rejected";
};

export type SubmissionRow = { week_id: string; user_id: string; note: string | null; submitted_at: string };

export type AssignmentRow = {
  id: string;
  week_id: string;
  user_id: string;
  date: string;
  start_time: string;
  end_time: string;
  source: "default" | "constraint" | "opener_request" | "manual";
  status: "confirmed" | "pending";
};

export type ManagerRequestRow = {
  id: string;
  week_id: string;
  user_id: string;
  date: string;
  start_time: string;
  end_time: string;
  reason: string | null;
  status: "pending" | "accepted" | "declined" | "cancelled";
  created_at: string;
  responded_at: string | null;
};

export type ChangeRequestRow = {
  id: string;
  week_id: string;
  user_id: string;
  date: string;
  kind: "off" | "hours";
  start_time: string | null;
  end_time: string | null;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};
