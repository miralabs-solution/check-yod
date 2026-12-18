export type EventStatus = "open" | "closed";
export type ReportActionType = "add" | "set_total" | "revert";
export type ReportSource = "public" | "staff";
export type FeedbackRating = "easy" | "ok" | "hard";
export type AdminRole = "admin" | "staff";

export type EventRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  event_date: string;
  venue: string;
  seats_per_table: number;
  staff_contact: string | null;
  status: EventStatus;
  created_at: string;
};

export type GenerationRow = {
  id: number;
  label: string;
  rep_name: string | null;
  rep_contact: string | null;
};

export type HeadcountReportRow = {
  id: string;
  event_id: string;
  generation_id: number;
  action_type: ReportActionType;
  delta: number;
  resulting_total: number;
  note: string | null;
  reporter_name: string | null;
  reporter_phone: string | null;
  source: ReportSource;
  created_at: string;
};

export type FeedbackRow = {
  id: string;
  event_id: string;
  rating: FeedbackRating;
  comment: string | null;
  created_at: string;
};

export type AdminUserRow = {
  id: string;
  email: string;
  display_name: string | null;
  role: AdminRole;
  is_active: boolean;
  onboarded_at: string;
  created_at: string;
};

export type EventGenerationSummaryRow = {
  event_id: string;
  generation_id: number;
  label: string;
  rep_name: string | null;
  rep_contact: string | null;
  current_headcount: number;
  latest_report_id: string | null;
  latest_note: string | null;
  latest_reporter_name: string | null;
  latest_source: ReportSource | null;
  latest_updated_at: string | null;
};

export type Database = {
  public: {
    Tables: {
      events: {
        Row: EventRow;
        Insert: {
          id?: string;
          slug: string;
          title: string;
          description?: string | null;
          event_date: string;
          venue: string;
          seats_per_table?: number;
          staff_contact?: string | null;
          status?: EventStatus;
          created_at?: string;
        };
        Update: {
          slug?: string;
          title?: string;
          description?: string | null;
          event_date?: string;
          venue?: string;
          seats_per_table?: number;
          staff_contact?: string | null;
          status?: EventStatus;
        };
        Relationships: [];
      };
      generations: {
        Row: GenerationRow;
        Insert: {
          id: number;
          label: string;
          rep_name?: string | null;
          rep_contact?: string | null;
        };
        Update: {
          label?: string;
          rep_name?: string | null;
          rep_contact?: string | null;
        };
        Relationships: [];
      };
      headcount_reports: {
        Row: HeadcountReportRow;
        Insert: {
          id?: string;
          event_id: string;
          generation_id: number;
          action_type: ReportActionType;
          delta: number;
          resulting_total: number;
          note?: string | null;
          reporter_name?: string | null;
          reporter_phone?: string | null;
          source?: ReportSource;
          created_at?: string;
        };
        Update: {
          note?: string | null;
          reporter_name?: string | null;
          reporter_phone?: string | null;
        };
        Relationships: [];
      };
      feedbacks: {
        Row: FeedbackRow;
        Insert: {
          id?: string;
          event_id: string;
          rating: FeedbackRating;
          comment?: string | null;
          created_at?: string;
        };
        Update: {
          rating?: FeedbackRating;
          comment?: string | null;
        };
        Relationships: [];
      };
      admin_users: {
        Row: AdminUserRow;
        Insert: {
          id?: string;
          email: string;
          display_name?: string | null;
          role?: AdminRole;
          is_active?: boolean;
          onboarded_at?: string;
          created_at?: string;
        };
        Update: {
          email?: string;
          display_name?: string | null;
          role?: AdminRole;
          is_active?: boolean;
        };
        Relationships: [];
      };
    };
    Views: {
      v_event_generation_summary: {
        Row: EventGenerationSummaryRow;
        Relationships: [];
      };
    };
    Functions: {
      submit_headcount_report: {
        Args: {
          p_event_id: string;
          p_generation_id: number;
          p_action_type: "add" | "set_total";
          p_amount: number;
          p_note?: string | null;
          p_reporter_name?: string | null;
          p_reporter_phone?: string | null;
          p_source?: ReportSource;
        };
        Returns: HeadcountReportRow;
      };
      revert_headcount_report: {
        Args: {
          p_report_id: string;
          p_staff_name?: string | null;
        };
        Returns: HeadcountReportRow;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
