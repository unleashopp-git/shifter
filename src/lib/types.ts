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
