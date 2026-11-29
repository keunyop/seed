export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  seed: {
    Tables: {
      attendance_records: {
        Row: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          session_id: string;
          child_id: string;
          status: "present" | "absent" | null;
          qt_completed: boolean;
          note: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          session_id: string;
          child_id: string;
          status?: "present" | "absent" | null;
          qt_completed?: boolean;
          note?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          ministry_group?: 'elementary' | 'awana';
          session_id?: string;
          child_id?: string;
          status?: "present" | "absent" | null;
          qt_completed?: boolean;
          note?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      attendance_memos: {
        Row: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          session_date: string;
          class_id: string | null;
          teacher_id: string | null;
          note: string;
          is_secret: boolean;
          acknowledged_at: string | null;
          acknowledged_by_teacher_id: string | null;
          saved_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          session_date: string;
          class_id?: string | null;
          teacher_id?: string | null;
          note: string;
          is_secret?: boolean;
          acknowledged_at?: string | null;
          acknowledged_by_teacher_id?: string | null;
          saved_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          ministry_group?: 'elementary' | 'awana';
          session_date?: string;
          class_id?: string | null;
          teacher_id?: string | null;
          note?: string;
          is_secret?: boolean;
          acknowledged_at?: string | null;
          acknowledged_by_teacher_id?: string | null;
          saved_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      attendance_sessions: {
        Row: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          session_date: string;
          note: string;
          share_with_pastor: boolean;
          saved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          session_date: string;
          note?: string;
          share_with_pastor?: boolean;
          saved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          ministry_group?: 'elementary' | 'awana';
          session_date?: string;
          note?: string;
          share_with_pastor?: boolean;
          saved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      child_parents: {
        Row: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          child_id: string;
          relation: "father" | "mother" | "other";
          name: string;
          phone: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          child_id: string;
          relation?: "father" | "mother" | "other";
          name?: string;
          phone?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          ministry_group?: 'elementary' | 'awana';
          child_id?: string;
          relation?: "father" | "mother" | "other";
          name?: string;
          phone?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      children: {
        Row: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          class_id: string | null;
          name: string;
          photo_data_url: string | null;
          gender: "male" | "female" | "unspecified";
          birth_date: string | null;
          birth_year: number | null;
          birth_month: number | null;
          birth_day: number | null;
          address: string | null;
          email: string | null;
          registered_at: string | null;
          long_absence_manual: boolean;
          long_absence_marked_on: string | null;
          long_absence_reset_on: string | null;
          notes: string | null;
          is_active: boolean;
          is_inactive: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          class_id?: string | null;
          name: string;
          photo_data_url?: string | null;
          gender?: "male" | "female" | "unspecified";
          birth_date?: string | null;
          birth_year?: number | null;
          birth_month?: number | null;
          birth_day?: number | null;
          address?: string | null;
          email?: string | null;
          registered_at?: string | null;
          long_absence_manual?: boolean;
          long_absence_marked_on?: string | null;
          long_absence_reset_on?: string | null;
          notes?: string | null;
          is_active?: boolean;
          is_inactive?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          ministry_group?: 'elementary' | 'awana';
          class_id?: string | null;
          name?: string;
          photo_data_url?: string | null;
          gender?: "male" | "female" | "unspecified";
          birth_date?: string | null;
          birth_year?: number | null;
          birth_month?: number | null;
          birth_day?: number | null;
          address?: string | null;
          email?: string | null;
          registered_at?: string | null;
          long_absence_manual?: boolean;
          long_absence_marked_on?: string | null;
          long_absence_reset_on?: string | null;
          notes?: string | null;
          is_active?: boolean;
          is_inactive?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      classes: {
        Row: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          name: string;
          teacher_id: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          name: string;
          teacher_id?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          ministry_group?: 'elementary' | 'awana';
          name?: string;
          teacher_id?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      family_open_app_state: {
        Row: {
          id: string;
          state: Json;
          updated_at: string;
        };
        Insert: {
          id?: string;
          state: Json;
          updated_at?: string;
        };
        Update: {
          id?: string;
          state?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          slug: string;
          name: string;
          department: string | null;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          department?: string | null;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          department?: string | null;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      teachers: {
        Row: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          name: string;
          photo_data_url: string | null;
          birth_date: string | null;
          birth_month: number | null;
          birth_day: number | null;
          phone: string | null;
          is_admin: boolean;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          organization_id: string;
          ministry_group: 'elementary' | 'awana';
          name: string;
          photo_data_url?: string | null;
          birth_date?: string | null;
          birth_month?: number | null;
          birth_day?: number | null;
          phone?: string | null;
          is_admin?: boolean;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          ministry_group?: 'elementary' | 'awana';
          name?: string;
          photo_data_url?: string | null;
          birth_date?: string | null;
          birth_month?: number | null;
          birth_day?: number | null;
          phone?: string | null;
          is_admin?: boolean;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      qt_check_teacher: { Args: { p_teacher: string }; Returns: undefined };
      qt_read: { Args: { p_date: string; p_teacher: string; p_edit?: boolean }; Returns: Json };
      qt_list: { Args: { p_teacher: string }; Returns: Json };
      qt_roster: { Args: { p_date: string; p_teacher: string }; Returns: Json };
      qt_set_roster: { Args: { p_date: string; p_teacher: string; p_revision: number; p_ids: string[] }; Returns: Json };
      qt_reset: { Args: { p_date: string; p_teacher: string; p_revision: number }; Returns: Json };
      qt_save: { Args: { p_date: string; p_teacher: string; p_revision: number; p_questions: Json }; Returns: Json };
      qt_command: { Args: { p_date: string; p_teacher: string; p_revision: number; p_action: string; p_choice?: number }; Returns: Json };
      set_child_inactive: {
        Args: { p_child_id: string; p_is_inactive: boolean };
        Returns: { child_id: string; is_inactive: boolean }[];
      };
      get_child_long_absence_states: {
        Args: { p_child_id?: string | null };
        Returns: {
          child_id: string;
          is_long_term_absent: boolean;
          consecutive_absence_weeks: number;
          as_of_date: string;
        }[];
      };
      set_child_long_absence: {
        Args: { p_child_id: string; p_is_long_term_absent: boolean };
        Returns: {
          child_id: string;
          is_long_term_absent: boolean;
          consecutive_absence_weeks: number;
          as_of_date: string;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
