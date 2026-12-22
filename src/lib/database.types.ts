export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      attendance: {
        Row: {
          absence_reason: string | null
          checked_by: string | null
          meeting: boolean
          member_id: string
          updated_at: string
          week_start: string
          worship: boolean
        }
        ComputedFields: never
        Insert: {
          absence_reason?: string | null
          checked_by?: string | null
          meeting?: boolean
          member_id: string
          updated_at?: string
          week_start: string
          worship?: boolean
        }
        Update: {
          absence_reason?: string | null
          checked_by?: string | null
          meeting?: boolean
          member_id?: string
          updated_at?: string
          week_start?: string
          worship?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "attendance_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_sync_log: {
        Row: {
          id: number
          message: string | null
          status: string
          synced_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          message?: string | null
          status: string
          synced_at?: string
          week_start: string
        }
        Update: {
          id?: never
          message?: string | null
          status?: string
          synced_at?: string
          week_start?: string
        }
        Relationships: []
      }
      docs_dirty_weeks: {
        Row: {
          changed_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          week_start: string
        }
        Update: {
          changed_at?: string
          week_start?: string
        }
        Relationships: []
      }
      docs_sync_state: {
        Row: {
          id: number
          last_error: string | null
          last_error_at: string | null
          last_ok_at: string | null
          last_pull_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          last_pull_at?: string | null
        }
        Update: {
          id?: number
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          last_pull_at?: string | null
        }
        Relationships: []
      }
      events: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string | null
          id: string
          place: string | null
          start_date: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          place?: string | null
          start_date: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          place?: string | null
          start_date?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_notes: {
        Row: {
          content: string
          updated_at: string
          updated_by: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          content: string
          updated_at?: string
          updated_by?: string | null
          week_start: string
        }
        Update: {
          content?: string
          updated_at?: string
          updated_by?: string | null
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_contacts: {
        Row: {
          faith: string | null
          hometown: string | null
          job: string | null
          member_id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          faith?: string | null
          hometown?: string | null
          job?: string | null
          member_id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          faith?: string | null
          hometown?: string | null
          job?: string | null
          member_id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_contacts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          active: boolean
          auth_user_id: string | null
          birthday: string | null
          created_at: string
          display_name: string
          id: string
          leader_title: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          auth_user_id?: string | null
          birthday?: string | null
          created_at?: string
          display_name: string
          id?: string
          leader_title?: string | null
          role?: string
        }
        Update: {
          active?: boolean
          auth_user_id?: string | null
          birthday?: string | null
          created_at?: string
          display_name?: string
          id?: string
          leader_title?: string | null
          role?: string
        }
        Relationships: []
      }
      notices: {
        Row: {
          body: string
          created_at: string
          id: string
          log_key: string
          member_id: string
          read_at: string | null
          tag: string | null
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          log_key: string
          member_id: string
          read_at?: string | null
          tag?: string | null
          title: string
          url?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          log_key?: string
          member_id?: string
          read_at?: string | null
          tag?: string | null
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "notices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          caption: string | null
          created_at: string
          event_id: string | null
          id: string
          storage_path: string
          taken_at: string | null
          thumb_path: string | null
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          event_id?: string | null
          id?: string
          storage_path: string
          taken_at?: string | null
          thumb_path?: string | null
          uploaded_by?: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          event_id?: string | null
          id?: string
          storage_path?: string
          taken_at?: string | null
          thumb_path?: string | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "photos_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_requests: {
        Row: {
          content: string
          created_at: string
          id: string
          member_id: string
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          member_id?: string
          updated_at?: string
          week_start: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          member_id?: string
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          member_id: string
          p256dh: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          member_id: string
          p256dh: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          member_id?: string
          p256dh?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      sarangbang_members: {
        Row: {
          member_id: string
          sarangbang_id: string
          term_id: string
        }
        ComputedFields: never
        Insert: {
          member_id: string
          sarangbang_id: string
          term_id: string
        }
        Update: {
          member_id?: string
          sarangbang_id?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sarangbang_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sarangbang_members_sarangbang_id_term_id_fkey"
            columns: ["sarangbang_id", "term_id"]
            isOneToOne: false
            referencedRelation: "sarangbangs"
            referencedColumns: ["id", "term_id"]
          },
          {
            foreignKeyName: "sarangbang_members_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "sarangbang_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      sarangbang_terms: {
        Row: {
          end_date: string | null
          id: string
          is_current: boolean
          name: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          end_date?: string | null
          id?: string
          is_current?: boolean
          name: string
          start_date: string
        }
        Update: {
          end_date?: string | null
          id?: string
          is_current?: boolean
          name?: string
          start_date?: string
        }
        Relationships: []
      }
      sarangbangs: {
        Row: {
          id: string
          leader_id: string | null
          name: string
          sort_order: number
          term_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          leader_id?: string | null
          name: string
          sort_order?: number
          term_id: string
        }
        Update: {
          id?: string
          leader_id?: string | null
          name?: string
          sort_order?: number
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sarangbangs_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sarangbangs_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "sarangbang_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      visit_members: {
        Row: {
          member_id: string
          visit_id: string
        }
        ComputedFields: never
        Insert: {
          member_id: string
          visit_id: string
        }
        Update: {
          member_id?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visit_members_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
        ]
      }
      visits: {
        Row: {
          content: string
          created_at: string
          id: string
          place: string | null
          status: string
          updated_at: string
          visit_date: string
          written_by: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          place?: string | null
          status?: string
          updated_at?: string
          visit_date: string
          written_by?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          place?: string | null
          status?: string
          updated_at?: string
          visit_date?: string
          written_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "visits_written_by_fkey"
            columns: ["written_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_assign_member: {
        Args: { p_member: string; p_sarangbang: string; p_term: string }
        Returns: undefined
      }
      admin_create_term: {
        Args: {
          p_copy_from?: string
          p_end: string
          p_name: string
          p_start: string
        }
        Returns: string
      }
      admin_delete_member: { Args: { p_member_id: string }; Returns: undefined }
      admin_delete_round: { Args: { p_term: string }; Returns: undefined }
      admin_docs_sync_key: { Args: Record<PropertyKey, never>; Returns: string }
      admin_get_join_code: { Args: Record<PropertyKey, never>; Returns: string }
      admin_list_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          birthday: string
          created_at: string
          display_name: string
          faith: string
          has_logged_in: boolean
          hometown: string
          id: string
          job: string
          leader_title: string
          locked_until: string
          must_change_pin: boolean
          phone: string
          role: string
        }[]
      }
      admin_reset_pin: {
        Args: { p_member_id: string; p_pin: string }
        Returns: undefined
      }
      admin_save_round: {
        Args: { p_rooms: Json; p_start: string; p_term: string }
        Returns: string
      }
      admin_set_active: {
        Args: { p_active: boolean; p_member_id: string }
        Returns: undefined
      }
      admin_set_current_term: { Args: { p_term: string }; Returns: undefined }
      admin_set_join_code: { Args: { p_code: string }; Returns: undefined }
      admin_storage_usage: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_update_member: {
        Args: {
          p_birthday?: string
          p_member_id: string
          p_name: string
          p_phone?: string
          p_role: string
          p_title?: string
        }
        Returns: undefined
      }
      change_my_pin: {
        Args: { p_current: string; p_new: string }
        Returns: Json
      }
      delete_push_subscription: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
      docs_check_key: { Args: { p_key: string }; Returns: boolean }
      docs_week_payload: { Args: { p_week: string }; Returns: Json }
      mark_notices_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      my_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      pin_login_find_auth_user: { Args: { p_email: string }; Returns: string }
      pin_login_link: {
        Args: {
          p_auth_password: string
          p_auth_user_id: string
          p_member_id: string
        }
        Returns: undefined
      }
      pin_login_verify: {
        Args: { p_name: string; p_pin: string }
        Returns: Json
      }
      pin_register: {
        Args: {
          p_birthday?: string
          p_code: string
          p_faith?: string
          p_hometown?: string
          p_job?: string
          p_name: string
          p_phone?: string
          p_pin: string
        }
        Returns: Json
      }
      push_collect: {
        Args: { p_slot: string; p_today: string }
        Returns: {
          auth: string
          body: string
          endpoint: string
          log_key: string
          member_id: string
          p256dh: string
          tag: string
          title: string
          url: string
        }[]
      }
      push_drop_subscription: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
      push_due: {
        Args: { p_slot: string; p_today: string }
        Returns: {
          auth: string
          body: string
          endpoint: string
          log_key: string
          member_id: string
          p256dh: string
          tag: string
          title: string
          url: string
        }[]
      }
      push_mark_sent: { Args: { p_keys: string[] }; Returns: undefined }
      push_public_key: { Args: Record<PropertyKey, never>; Returns: string }
      push_service_config: { Args: Record<PropertyKey, never>; Returns: Json }
      push_store_vapid: {
        Args: { p_private: string; p_public: string }
        Returns: undefined
      }
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      save_visit: {
        Args: {
          p_content: string
          p_date: string
          p_id: string
          p_member_id: string
          p_status: string
        }
        Returns: string
      }
      set_absence_reason: {
        Args: { p_member_id: string; p_reason: string; p_week: string }
        Returns: undefined
      }
      set_attendance: {
        Args: {
          p_meeting: boolean
          p_member_id: string
          p_week: string
          p_worship: boolean
        }
        Returns: undefined
      }
      set_meeting_note: {
        Args: { p_content: string; p_week: string }
        Returns: undefined
      }
      update_my_info: {
        Args: {
          p_birthday: string
          p_faith: string
          p_hometown: string
          p_job: string
          p_phone: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

