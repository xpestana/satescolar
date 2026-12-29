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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      _docker_migrations: {
        Row: {
          applied_at: string
          filename: string
        }
        Insert: {
          applied_at?: string
          filename: string
        }
        Update: {
          applied_at?: string
          filename?: string
        }
        Relationships: []
      }
      attendance_records: {
        Row: {
          attendance_date: string
          attendance_time: string
          attendance_timestamp: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          momento: number | null
          notification_email: string | null
          notification_sent: boolean
          record_type: string
          school_id: string
          school_year_id: string | null
          section_id: string | null
          status: string
          subject_id: string | null
          token_id: string | null
        }
        Insert: {
          attendance_date?: string
          attendance_time?: string
          attendance_timestamp?: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          momento?: number | null
          notification_email?: string | null
          notification_sent?: boolean
          record_type?: string
          school_id: string
          school_year_id?: string | null
          section_id?: string | null
          status?: string
          subject_id?: string | null
          token_id?: string | null
        }
        Update: {
          attendance_date?: string
          attendance_time?: string
          attendance_timestamp?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          momento?: number | null
          notification_email?: string | null
          notification_sent?: boolean
          record_type?: string
          school_id?: string
          school_year_id?: string | null
          section_id?: string | null
          status?: string
          subject_id?: string | null
          token_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "school_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_token_id_fkey"
            columns: ["token_id"]
            isOneToOne: false
            referencedRelation: "attendance_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_tokens: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          is_active: boolean
          school_id: string
          token: string
        }
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          is_active?: boolean
          school_id: string
          token?: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          is_active?: boolean
          school_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_tokens_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      bcv_rates: {
        Row: {
          currency: string
          fetched_at: string
          id: string
          published_date: string
          rate_to_ves: number
        }
        Insert: {
          currency: string
          fetched_at?: string
          id?: string
          published_date: string
          rate_to_ves: number
        }
        Update: {
          currency?: string
          fetched_at?: string
          id?: string
          published_date?: string
          rate_to_ves?: number
        }
        Relationships: []
      }
      boleta_templates: {
        Row: {
          applicable_grades: string[] | null
          config: Json
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          level: string
          name: string
          paper_height_mm: number
          paper_width_mm: number
          school_id: string
          updated_at: string
        }
        Insert: {
          applicable_grades?: string[] | null
          config?: Json
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          level?: string
          name: string
          paper_height_mm?: number
          paper_width_mm?: number
          school_id: string
          updated_at?: string
        }
        Update: {
          applicable_grades?: string[] | null
          config?: Json
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          level?: string
          name?: string
          paper_height_mm?: number
          paper_width_mm?: number
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "boleta_templates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      carnet_config: {
        Row: {
          created_at: string
          id: string
          layout_config: Json
          primary_color: string
          school_id: string
          secondary_color: string
          updated_at: string
          watermark_opacity: number
          watermark_size: number
          watermark_url: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          layout_config?: Json
          primary_color?: string
          school_id: string
          secondary_color?: string
          updated_at?: string
          watermark_opacity?: number
          watermark_size?: number
          watermark_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          layout_config?: Json
          primary_color?: string
          school_id?: string
          secondary_color?: string
          updated_at?: string
          watermark_opacity?: number
          watermark_size?: number
          watermark_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carnet_config_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          created_at: string
          id: string
          legacy_id: number | null
          name: string
          state_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          legacy_id?: number | null
          name: string
          state_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          legacy_id?: number | null
          name?: string
          state_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cities_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_access_codes: {
        Row: {
          access_code: string
          created_at: string
          failed_attempts: number
          id: string
          is_active: boolean
          locked_until: string | null
          school_id: string
          school_year_id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          access_code?: string
          created_at?: string
          failed_attempts?: number
          id?: string
          is_active?: boolean
          locked_until?: string | null
          school_id: string
          school_year_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          access_code?: string
          created_at?: string
          failed_attempts?: number
          id?: string
          is_active?: boolean
          locked_until?: string | null
          school_id?: string
          school_year_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_access_codes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_access_codes_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_access_codes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_access_log: {
        Row: {
          access_type: string
          created_at: string
          id: string
          ip_address: string | null
          school_id: string
          student_id: string
          user_id: string
        }
        Insert: {
          access_type?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          school_id: string
          student_id: string
          user_id: string
        }
        Update: {
          access_type?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          school_id?: string
          student_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_access_log_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_access_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_activities: {
        Row: {
          activity_type: string
          allow_late_submission: boolean
          allow_resubmission: boolean
          assignment_id: string
          created_at: string
          description: string | null
          due_date: string | null
          evaluation_plan_item_id: string | null
          external_url: string | null
          id: string
          instructions: string | null
          max_score: number | null
          publish_date: string | null
          school_id: string
          status: string
          title: string
          topic_id: string | null
          updated_at: string
        }
        Insert: {
          activity_type?: string
          allow_late_submission?: boolean
          allow_resubmission?: boolean
          assignment_id: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          evaluation_plan_item_id?: string | null
          external_url?: string | null
          id?: string
          instructions?: string | null
          max_score?: number | null
          publish_date?: string | null
          school_id: string
          status?: string
          title: string
          topic_id?: string | null
          updated_at?: string
        }
        Update: {
          activity_type?: string
          allow_late_submission?: boolean
          allow_resubmission?: boolean
          assignment_id?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          evaluation_plan_item_id?: string | null
          external_url?: string | null
          id?: string
          instructions?: string | null
          max_score?: number | null
          publish_date?: string | null
          school_id?: string
          status?: string
          title?: string
          topic_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_activities_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_activities_evaluation_plan_item_id_fkey"
            columns: ["evaluation_plan_item_id"]
            isOneToOne: false
            referencedRelation: "evaluation_plan_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_activities_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_activities_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "classroom_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_activity_attachments: {
        Row: {
          activity_id: string
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          school_id: string
        }
        Insert: {
          activity_id: string
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          school_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_activity_attachments_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "classroom_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_activity_attachments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_comments: {
        Row: {
          activity_id: string | null
          as_student_id: string | null
          author_id: string
          content: string
          created_at: string
          id: string
          is_private: boolean
          post_id: string | null
          school_id: string
          target_student_id: string | null
          updated_at: string
        }
        Insert: {
          activity_id?: string | null
          as_student_id?: string | null
          author_id: string
          content?: string
          created_at?: string
          id?: string
          is_private?: boolean
          post_id?: string | null
          school_id: string
          target_student_id?: string | null
          updated_at?: string
        }
        Update: {
          activity_id?: string | null
          as_student_id?: string | null
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          is_private?: boolean
          post_id?: string | null
          school_id?: string
          target_student_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_comments_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "classroom_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_comments_as_student_id_fkey"
            columns: ["as_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "classroom_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_comments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_comments_target_student_id_fkey"
            columns: ["target_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_config: {
        Row: {
          allow_student_comments: boolean
          allow_student_posts: boolean
          assignment_id: string
          color: string
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          is_archived: boolean
          rules: string | null
          school_id: string
          updated_at: string
          welcome_message: string | null
        }
        Insert: {
          allow_student_comments?: boolean
          allow_student_posts?: boolean
          assignment_id: string
          color?: string
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          rules?: string | null
          school_id: string
          updated_at?: string
          welcome_message?: string | null
        }
        Update: {
          allow_student_comments?: boolean
          allow_student_posts?: boolean
          assignment_id?: string
          color?: string
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          rules?: string | null
          school_id?: string
          updated_at?: string
          welcome_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "classroom_config_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_config_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_events: {
        Row: {
          activity_id: string | null
          assignment_id: string
          created_at: string
          description: string | null
          event_date: string
          event_end_date: string | null
          event_type: string
          id: string
          school_id: string
          title: string
          updated_at: string
        }
        Insert: {
          activity_id?: string | null
          assignment_id: string
          created_at?: string
          description?: string | null
          event_date: string
          event_end_date?: string | null
          event_type?: string
          id?: string
          school_id: string
          title: string
          updated_at?: string
        }
        Update: {
          activity_id?: string | null
          assignment_id?: string
          created_at?: string
          description?: string | null
          event_date?: string
          event_end_date?: string | null
          event_type?: string
          id?: string
          school_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_events_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "classroom_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_events_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string | null
          notification_type: string
          recipient_id: string
          reference_id: string | null
          reference_type: string | null
          school_id: string
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          notification_type: string
          recipient_id: string
          reference_id?: string | null
          reference_type?: string | null
          school_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          notification_type?: string
          recipient_id?: string
          reference_id?: string | null
          reference_type?: string | null
          school_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_notifications_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_post_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          post_id: string
          school_id: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          post_id: string
          school_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          post_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_post_attachments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "classroom_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_post_attachments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_posts: {
        Row: {
          allow_comments: boolean
          assignment_id: string
          author_id: string
          content: string
          created_at: string
          id: string
          is_pinned: boolean
          post_type: string
          scheduled_at: string | null
          school_id: string
          status: string
          title: string | null
          topic_id: string | null
          updated_at: string
        }
        Insert: {
          allow_comments?: boolean
          assignment_id: string
          author_id: string
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          post_type?: string
          scheduled_at?: string | null
          school_id: string
          status?: string
          title?: string | null
          topic_id?: string | null
          updated_at?: string
        }
        Update: {
          allow_comments?: boolean
          assignment_id?: string
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          post_type?: string
          scheduled_at?: string | null
          school_id?: string
          status?: string
          title?: string | null
          topic_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_posts_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_posts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_posts_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "classroom_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_reactions: {
        Row: {
          activity_id: string | null
          as_student_id: string | null
          author_id: string
          created_at: string
          emoji: string
          id: string
          post_id: string | null
          school_id: string
        }
        Insert: {
          activity_id?: string | null
          as_student_id?: string | null
          author_id: string
          created_at?: string
          emoji: string
          id?: string
          post_id?: string | null
          school_id: string
        }
        Update: {
          activity_id?: string | null
          as_student_id?: string | null
          author_id?: string
          created_at?: string
          emoji?: string
          id?: string
          post_id?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_reactions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "classroom_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_reactions_as_student_id_fkey"
            columns: ["as_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "classroom_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_reactions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_rubric_criteria: {
        Row: {
          created_at: string
          criterion_name: string
          description: string | null
          display_order: number
          id: string
          levels: Json
          max_points: number
          rubric_id: string
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          criterion_name: string
          description?: string | null
          display_order?: number
          id?: string
          levels?: Json
          max_points?: number
          rubric_id: string
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criterion_name?: string
          description?: string | null
          display_order?: number
          id?: string
          levels?: Json
          max_points?: number
          rubric_id?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_rubric_criteria_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "classroom_rubrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_rubric_criteria_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_rubrics: {
        Row: {
          activity_id: string
          created_at: string
          id: string
          max_score: number
          school_id: string
          title: string
          updated_at: string
        }
        Insert: {
          activity_id: string
          created_at?: string
          id?: string
          max_score?: number
          school_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          id?: string
          max_score?: number
          school_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_rubrics_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: true
            referencedRelation: "classroom_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_rubrics_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_submission_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          school_id: string
          submission_id: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          school_id: string
          submission_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          school_id?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_submission_attachments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_submission_attachments_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "classroom_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_submissions: {
        Row: {
          activity_id: string
          content: string | null
          created_at: string
          feedback: string | null
          graded_at: string | null
          graded_by: string | null
          id: string
          school_id: string
          score: number | null
          status: string
          student_id: string
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          activity_id: string
          content?: string | null
          created_at?: string
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          school_id: string
          score?: number | null
          status?: string
          student_id: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          activity_id?: string
          content?: string | null
          created_at?: string
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          school_id?: string
          score?: number | null
          status?: string
          student_id?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_submissions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "classroom_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_submissions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_topics: {
        Row: {
          assignment_id: string
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_archived: boolean
          is_visible: boolean
          name: string
          school_id: string
          updated_at: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_archived?: boolean
          is_visible?: boolean
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_archived?: boolean
          is_visible?: boolean
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_topics_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_topics_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      client_accounts: {
        Row: {
          account_type: string
          billing_start_month: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          demo_ends_on: string | null
          id: string
          monthly_fee_usd: number | null
          notify_owner: boolean
          observations: string | null
          reminder_days: number[] | null
          reminders_enabled: boolean
          school_id: string
          updated_at: string
        }
        Insert: {
          account_type?: string
          billing_start_month?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          demo_ends_on?: string | null
          id?: string
          monthly_fee_usd?: number | null
          notify_owner?: boolean
          observations?: string | null
          reminder_days?: number[] | null
          reminders_enabled?: boolean
          school_id: string
          updated_at?: string
        }
        Update: {
          account_type?: string
          billing_start_month?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          demo_ends_on?: string | null
          id?: string
          monthly_fee_usd?: number | null
          notify_owner?: boolean
          observations?: string | null
          reminder_days?: number[] | null
          reminders_enabled?: boolean
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_accounts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      client_billing_contacts: {
        Row: {
          client_account_id: string
          created_at: string
          email: string
          id: string
          is_active: boolean
          name: string | null
          role_label: string | null
        }
        Insert: {
          client_account_id: string
          created_at?: string
          email: string
          id?: string
          is_active?: boolean
          name?: string | null
          role_label?: string | null
        }
        Update: {
          client_account_id?: string
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          name?: string | null
          role_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_billing_contacts_client_account_id_fkey"
            columns: ["client_account_id"]
            isOneToOne: false
            referencedRelation: "client_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      client_billing_emails: {
        Row: {
          client_account_id: string
          error_message: string | null
          id: string
          kind: string
          months: string[]
          recipients: string[]
          sent_at: string
          sent_by: string | null
          status: string
          subject: string
          triggered_by: string
        }
        Insert: {
          client_account_id: string
          error_message?: string | null
          id?: string
          kind: string
          months?: string[]
          recipients?: string[]
          sent_at?: string
          sent_by?: string | null
          status: string
          subject: string
          triggered_by?: string
        }
        Update: {
          client_account_id?: string
          error_message?: string | null
          id?: string
          kind?: string
          months?: string[]
          recipients?: string[]
          sent_at?: string
          sent_by?: string | null
          status?: string
          subject?: string
          triggered_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_billing_emails_client_account_id_fkey"
            columns: ["client_account_id"]
            isOneToOne: false
            referencedRelation: "client_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      client_billing_payments: {
        Row: {
          amount_usd: number | null
          client_account_id: string
          created_at: string
          id: string
          method: string | null
          notes: string | null
          paid_on: string
          period_month: string
          recorded_by: string | null
          reference: string | null
          status: string
        }
        Insert: {
          amount_usd?: number | null
          client_account_id: string
          created_at?: string
          id?: string
          method?: string | null
          notes?: string | null
          paid_on?: string
          period_month: string
          recorded_by?: string | null
          reference?: string | null
          status?: string
        }
        Update: {
          amount_usd?: number | null
          client_account_id?: string
          created_at?: string
          id?: string
          method?: string | null
          notes?: string | null
          paid_on?: string
          period_month?: string
          recorded_by?: string | null
          reference?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_billing_payments_client_account_id_fkey"
            columns: ["client_account_id"]
            isOneToOne: false
            referencedRelation: "client_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      client_billing_settings: {
        Row: {
          contact_phone: string | null
          id: boolean
          payment_instructions: string | null
          reminder_days: number[]
          updated_at: string
        }
        Insert: {
          contact_phone?: string | null
          id?: boolean
          payment_instructions?: string | null
          reminder_days?: number[]
          updated_at?: string
        }
        Update: {
          contact_phone?: string | null
          id?: boolean
          payment_instructions?: string | null
          reminder_days?: number[]
          updated_at?: string
        }
        Relationships: []
      }
      concept_exonerations: {
        Row: {
          amount_ves: number
          balance_id: string
          created_at: string
          created_by: string | null
          currency: string
          exchange_rate: number
          id: string
          original_amount: number | null
          payment_id: string | null
          plan_concept_id: string
          reason: string
          reverted_at: string | null
          reverted_by: string | null
          school_id: string
          school_year_id: string
          student_id: string
        }
        Insert: {
          amount_ves: number
          balance_id: string
          created_at?: string
          created_by?: string | null
          currency?: string
          exchange_rate?: number
          id?: string
          original_amount?: number | null
          payment_id?: string | null
          plan_concept_id: string
          reason: string
          reverted_at?: string | null
          reverted_by?: string | null
          school_id: string
          school_year_id: string
          student_id: string
        }
        Update: {
          amount_ves?: number
          balance_id?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          exchange_rate?: number
          id?: string
          original_amount?: number | null
          payment_id?: string | null
          plan_concept_id?: string
          reason?: string
          reverted_at?: string | null
          reverted_by?: string | null
          school_id?: string
          school_year_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "concept_exonerations_balance_id_fkey"
            columns: ["balance_id"]
            isOneToOne: false
            referencedRelation: "student_concept_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concept_exonerations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concept_exonerations_plan_concept_id_fkey"
            columns: ["plan_concept_id"]
            isOneToOne: false
            referencedRelation: "payment_plan_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concept_exonerations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concept_exonerations_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concept_exonerations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      delinquency_config: {
        Row: {
          created_at: string
          id: string
          overdue_after_day: number
          reminder_days_of_month: Json | null
          reminder_days_of_week: Json | null
          reminder_mode: string
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          overdue_after_day?: number
          reminder_days_of_month?: Json | null
          reminder_days_of_week?: Json | null
          reminder_mode?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          overdue_after_day?: number
          reminder_days_of_month?: Json | null
          reminder_days_of_week?: Json | null
          reminder_mode?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delinquency_config_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      delinquency_notifications: {
        Row: {
          concepts_detail: Json
          created_at: string
          email_sent_to: string
          error_message: string | null
          family_id: string
          id: string
          school_id: string
          sent_at: string
          status: string
          student_id: string
          total_owed_ves: number
        }
        Insert: {
          concepts_detail?: Json
          created_at?: string
          email_sent_to: string
          error_message?: string | null
          family_id: string
          id?: string
          school_id: string
          sent_at?: string
          status?: string
          student_id: string
          total_owed_ves?: number
        }
        Update: {
          concepts_detail?: Json
          created_at?: string
          email_sent_to?: string
          error_message?: string | null
          family_id?: string
          id?: string
          school_id?: string
          sent_at?: string
          status?: string
          student_id?: string
          total_owed_ves?: number
        }
        Relationships: []
      }
      document_templates: {
        Row: {
          content_html: string
          created_at: string
          id: string
          name: string
          school_id: string
          signature_lines: Json
          updated_at: string
        }
        Insert: {
          content_html?: string
          created_at?: string
          id?: string
          name: string
          school_id: string
          signature_lines?: Json
          updated_at?: string
        }
        Update: {
          content_html?: string
          created_at?: string
          id?: string
          name?: string
          school_id?: string
          signature_lines?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_templates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      email_history: {
        Row: {
          body_html: string
          created_at: string
          error_message: string | null
          id: string
          recipient_count: number
          recipients: Json
          school_id: string
          sent_by: string
          status: string
          subject: string
        }
        Insert: {
          body_html: string
          created_at?: string
          error_message?: string | null
          id?: string
          recipient_count?: number
          recipients?: Json
          school_id: string
          sent_by: string
          status?: string
          subject: string
        }
        Update: {
          body_html?: string
          created_at?: string
          error_message?: string | null
          id?: string
          recipient_count?: number
          recipients?: Json
          school_id?: string
          sent_by?: string
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_history_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          body_html: string
          created_at: string | null
          id: string
          is_active: boolean
          primary_color: string
          school_id: string
          subject: string
          template_type: string
          text_color: string
          updated_at: string | null
        }
        Insert: {
          body_html: string
          created_at?: string | null
          id?: string
          is_active?: boolean
          primary_color?: string
          school_id: string
          subject: string
          template_type: string
          text_color?: string
          updated_at?: string | null
        }
        Update: {
          body_html?: string
          created_at?: string | null
          id?: string
          is_active?: boolean
          primary_color?: string
          school_id?: string
          subject?: string
          template_type?: string
          text_color?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_templates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_display_config: {
        Row: {
          created_at: string
          display_order: number
          field_label: string
          field_name: string
          id: string
          is_visible: boolean
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          field_label: string
          field_name: string
          id?: string
          is_visible?: boolean
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          field_label?: string
          field_name?: string
          id?: string
          is_visible?: boolean
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_display_config_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_planilla_sections: {
        Row: {
          created_at: string
          display_order: number
          field_names: Json
          id: string
          page_break_before: boolean
          school_id: string
          section_text: string | null
          section_type: string
          signature_block_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          field_names?: Json
          id?: string
          page_break_before?: boolean
          school_id: string
          section_text?: string | null
          section_type?: string
          signature_block_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          field_names?: Json
          id?: string
          page_break_before?: boolean
          school_id?: string
          section_text?: string | null
          section_type?: string
          signature_block_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_planilla_sections_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_planilla_sections_signature_block_id_fkey"
            columns: ["signature_block_id"]
            isOneToOne: false
            referencedRelation: "planilla_signature_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          created_at: string
          enrolled_at: string
          enrollment_date: string | null
          enrollment_type: string | null
          id: string
          observations: string | null
          school_id: string
          school_year_id: string
          section_id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          enrolled_at?: string
          enrollment_date?: string | null
          enrollment_type?: string | null
          id?: string
          observations?: string | null
          school_id: string
          school_year_id: string
          section_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enrolled_at?: string
          enrollment_date?: string | null
          enrollment_type?: string | null
          id?: string
          observations?: string | null
          school_id?: string
          school_year_id?: string
          section_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluation_plan_items: {
        Row: {
          assignment_id: string
          created_at: string
          description: string
          display_order: number
          id: string
          momento: number
          percentage: number | null
          school_id: string
          updated_at: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          description: string
          display_order?: number
          id?: string
          momento?: number
          percentage?: number | null
          school_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          momento?: number
          percentage?: number | null
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_plan_items_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluation_plan_items_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_rates: {
        Row: {
          currency: string
          id: string
          rate_to_ves: number
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          currency: string
          id?: string
          rate_to_ves?: number
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          currency?: string
          id?: string
          rate_to_ves?: number
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      families: {
        Row: {
          additional_phone: string | null
          address: string | null
          city_id: string | null
          contact_phone: string | null
          created_at: string
          default_invoice: Json | null
          dependents_count: number | null
          emergency_contact: string | null
          father_last_name: string | null
          housing_details: string | null
          housing_sector: string | null
          housing_type: string | null
          id: string
          income_contributor: string | null
          is_suspended: boolean
          monthly_housing_payment: string | null
          monthly_income: number | null
          mother_last_name: string | null
          municipality_id: string | null
          parents_marital_status: string | null
          parish_id: string | null
          property_ownership: string | null
          religion: string | null
          rooms_count: number | null
          state_id: string | null
          transport_companion: string | null
          transport_method: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          additional_phone?: string | null
          address?: string | null
          city_id?: string | null
          contact_phone?: string | null
          created_at?: string
          default_invoice?: Json | null
          dependents_count?: number | null
          emergency_contact?: string | null
          father_last_name?: string | null
          housing_details?: string | null
          housing_sector?: string | null
          housing_type?: string | null
          id?: string
          income_contributor?: string | null
          is_suspended?: boolean
          monthly_housing_payment?: string | null
          monthly_income?: number | null
          mother_last_name?: string | null
          municipality_id?: string | null
          parents_marital_status?: string | null
          parish_id?: string | null
          property_ownership?: string | null
          religion?: string | null
          rooms_count?: number | null
          state_id?: string | null
          transport_companion?: string | null
          transport_method?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          additional_phone?: string | null
          address?: string | null
          city_id?: string | null
          contact_phone?: string | null
          created_at?: string
          default_invoice?: Json | null
          dependents_count?: number | null
          emergency_contact?: string | null
          father_last_name?: string | null
          housing_details?: string | null
          housing_sector?: string | null
          housing_type?: string | null
          id?: string
          income_contributor?: string | null
          is_suspended?: boolean
          monthly_housing_payment?: string | null
          monthly_income?: number | null
          mother_last_name?: string | null
          municipality_id?: string | null
          parents_marital_status?: string | null
          parish_id?: string | null
          property_ownership?: string | null
          religion?: string | null
          rooms_count?: number | null
          state_id?: string | null
          transport_companion?: string | null
          transport_method?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "families_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_parish_id_fkey"
            columns: ["parish_id"]
            isOneToOne: false
            referencedRelation: "parishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "families_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      family_credits: {
        Row: {
          amount_ves: number
          applied_payment_id: string | null
          created_at: string
          created_by: string | null
          entry_type: string
          family_id: string
          id: string
          note: string
          school_id: string
          source_payment_id: string | null
        }
        Insert: {
          amount_ves: number
          applied_payment_id?: string | null
          created_at?: string
          created_by?: string | null
          entry_type: string
          family_id: string
          id?: string
          note?: string
          school_id: string
          source_payment_id?: string | null
        }
        Update: {
          amount_ves?: number
          applied_payment_id?: string | null
          created_at?: string
          created_by?: string | null
          entry_type?: string
          family_id?: string
          id?: string
          note?: string
          school_id?: string
          source_payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "family_credits_applied_payment_id_fkey"
            columns: ["applied_payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_credits_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_credits_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_credits_source_payment_id_fkey"
            columns: ["source_payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      family_schools: {
        Row: {
          created_at: string
          family_id: string
          id: string
          school_id: string
        }
        Insert: {
          created_at?: string
          family_id: string
          id?: string
          school_id: string
        }
        Update: {
          created_at?: string
          family_id?: string
          id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_schools_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_schools_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      final_grades: {
        Row: {
          absence_count: number
          adjustment_points: number
          assignment_id: string
          attendance_count: number
          created_at: string
          final_status: string | null
          grade_value: string | null
          id: string
          is_final_absentee: boolean
          momento: number
          observation: string | null
          school_id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          absence_count?: number
          adjustment_points?: number
          assignment_id: string
          attendance_count?: number
          created_at?: string
          final_status?: string | null
          grade_value?: string | null
          id?: string
          is_final_absentee?: boolean
          momento?: number
          observation?: string | null
          school_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          absence_count?: number
          adjustment_points?: number
          assignment_id?: string
          attendance_count?: number
          created_at?: string
          final_status?: string | null
          grade_value?: string | null
          id?: string
          is_final_absentee?: boolean
          momento?: number
          observation?: string | null
          school_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "final_grades_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "final_grades_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "final_grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      form_field_groups: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          form_type: Database["public"]["Enums"]["form_type"]
          id: string
          name: string
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          form_type: Database["public"]["Enums"]["form_type"]
          id?: string
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          form_type?: Database["public"]["Enums"]["form_type"]
          id?: string
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_field_groups_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      form_fields: {
        Row: {
          created_at: string
          field_label: string
          field_name: string
          field_order: number
          field_type: Database["public"]["Enums"]["field_type"]
          form_type: Database["public"]["Enums"]["form_type"]
          group_id: string | null
          id: string
          is_required: boolean
          is_visible: boolean
          options: Json | null
          placeholder: string | null
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          field_label: string
          field_name: string
          field_order?: number
          field_type?: Database["public"]["Enums"]["field_type"]
          form_type: Database["public"]["Enums"]["form_type"]
          group_id?: string | null
          id?: string
          is_required?: boolean
          is_visible?: boolean
          options?: Json | null
          placeholder?: string | null
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          field_label?: string
          field_name?: string
          field_order?: number
          field_type?: Database["public"]["Enums"]["field_type"]
          form_type?: Database["public"]["Enums"]["form_type"]
          group_id?: string | null
          id?: string
          is_required?: boolean
          is_visible?: boolean
          options?: Json | null
          placeholder?: string | null
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_fields_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "form_field_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_fields_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      gcrp_assignment_students: {
        Row: {
          assignment_id: string
          created_at: string
          id: string
          school_id: string
          student_id: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          id?: string
          school_id: string
          student_id: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          id?: string
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gcrp_assignment_students_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gcrp_assignment_students_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gcrp_assignment_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_certificates: {
        Row: {
          created_at: string
          id: string
          institutions: Json
          issue_date: string | null
          observations: string
          school_id: string
          student_id: string
          updated_at: string
          year_records: Json
        }
        Insert: {
          created_at?: string
          id?: string
          institutions?: Json
          issue_date?: string | null
          observations?: string
          school_id: string
          student_id: string
          updated_at?: string
          year_records?: Json
        }
        Update: {
          created_at?: string
          id?: string
          institutions?: Json
          issue_date?: string | null
          observations?: string
          school_id?: string
          student_id?: string
          updated_at?: string
          year_records?: Json
        }
        Relationships: [
          {
            foreignKeyName: "grade_certificates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_visibility_settings: {
        Row: {
          created_at: string
          id: string
          is_visible: boolean
          momento: number
          school_id: string
          school_year_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_visible?: boolean
          momento: number
          school_id: string
          school_year_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_visible?: boolean
          momento?: number
          school_id?: string
          school_year_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grade_visibility_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_visibility_settings_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
        ]
      }
      grades_config: {
        Row: {
          created_at: string
          diagnosis_signatures: Json
          id: string
          preschool_report_type: string
          preschool_template: string
          primary_report_type: string
          primary_template: string
          school_id: string
          secondary_template: string
          updated_at: string
          use_percentage_plan: boolean
        }
        Insert: {
          created_at?: string
          diagnosis_signatures?: Json
          id?: string
          preschool_report_type?: string
          preschool_template?: string
          primary_report_type?: string
          primary_template?: string
          school_id: string
          secondary_template?: string
          updated_at?: string
          use_percentage_plan?: boolean
        }
        Update: {
          created_at?: string
          diagnosis_signatures?: Json
          id?: string
          preschool_report_type?: string
          preschool_template?: string
          primary_report_type?: string
          primary_template?: string
          school_id?: string
          secondary_template?: string
          updated_at?: string
          use_percentage_plan?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "grades_config_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_templates: {
        Row: {
          background_image_url: string | null
          created_at: string | null
          description: string | null
          fields: Json
          id: string
          is_active: boolean
          name: string
          paper_height_mm: number
          paper_width_mm: number
          school_id: string
          updated_at: string | null
        }
        Insert: {
          background_image_url?: string | null
          created_at?: string | null
          description?: string | null
          fields?: Json
          id?: string
          is_active?: boolean
          name: string
          paper_height_mm?: number
          paper_width_mm?: number
          school_id: string
          updated_at?: string | null
        }
        Update: {
          background_image_url?: string | null
          created_at?: string | null
          description?: string | null
          fields?: Json
          id?: string
          is_active?: boolean
          name?: string
          paper_height_mm?: number
          paper_width_mm?: number
          school_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_templates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      municipalities: {
        Row: {
          created_at: string
          id: string
          legacy_id: number | null
          name: string
          state_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          legacy_id?: number | null
          name: string
          state_id: string
        }
        Update: {
          created_at?: string
          id?: string
          legacy_id?: number | null
          name?: string
          state_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "municipalities_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      parishes: {
        Row: {
          created_at: string
          id: string
          legacy_id: number | null
          municipality_id: string | null
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          legacy_id?: number | null
          municipality_id?: string | null
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          legacy_id?: number | null
          municipality_id?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "parishes_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_concepts: {
        Row: {
          concept_type: string
          created_at: string
          currency: string
          default_amount: number
          description: string | null
          id: string
          is_active: boolean
          lineage_id: string
          name: string
          school_id: string
          school_year_id: string
          updated_at: string
        }
        Insert: {
          concept_type?: string
          created_at?: string
          currency?: string
          default_amount?: number
          description?: string | null
          id?: string
          is_active?: boolean
          lineage_id: string
          name: string
          school_id: string
          school_year_id: string
          updated_at?: string
        }
        Update: {
          concept_type?: string
          created_at?: string
          currency?: string
          default_amount?: number
          description?: string | null
          id?: string
          is_active?: boolean
          lineage_id?: string
          name?: string
          school_id?: string
          school_year_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_concepts_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_edit_log: {
        Row: {
          after_snapshot: Json
          before_snapshot: Json
          created_at: string
          edited_by: string
          id: string
          payment_id: string
          reason: string
          school_id: string
        }
        Insert: {
          after_snapshot: Json
          before_snapshot: Json
          created_at?: string
          edited_by: string
          id?: string
          payment_id: string
          reason: string
          school_id: string
        }
        Update: {
          after_snapshot?: Json
          before_snapshot?: Json
          created_at?: string
          edited_by?: string
          id?: string
          payment_id?: string
          reason?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_edit_log_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_edit_log_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_items: {
        Row: {
          amount_ves: number
          created_at: string
          discount_amount_ves: number
          discount_original_amount: number | null
          discount_reason: string | null
          discount_type: string
          discount_value: number
          id: string
          is_partial: boolean
          original_amount: number | null
          payment_id: string
          plan_concept_id: string
          student_id: string | null
        }
        Insert: {
          amount_ves?: number
          created_at?: string
          discount_amount_ves?: number
          discount_original_amount?: number | null
          discount_reason?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_partial?: boolean
          original_amount?: number | null
          payment_id: string
          plan_concept_id: string
          student_id?: string | null
        }
        Update: {
          amount_ves?: number
          created_at?: string
          discount_amount_ves?: number
          discount_original_amount?: number | null
          discount_reason?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_partial?: boolean
          original_amount?: number | null
          payment_id?: string
          plan_concept_id?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_items_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_items_plan_concept_id_fkey"
            columns: ["plan_concept_id"]
            isOneToOne: false
            referencedRelation: "payment_plan_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_items_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_method_entries: {
        Row: {
          amount_original: number
          amount_ves: number
          bank_name: string | null
          created_at: string
          currency: string
          details: string | null
          exchange_rate: number
          id: string
          method: string
          payment_date: string
          payment_id: string
          reference_code: string | null
        }
        Insert: {
          amount_original?: number
          amount_ves?: number
          bank_name?: string | null
          created_at?: string
          currency?: string
          details?: string | null
          exchange_rate?: number
          id?: string
          method?: string
          payment_date?: string
          payment_id: string
          reference_code?: string | null
        }
        Update: {
          amount_original?: number
          amount_ves?: number
          bank_name?: string | null
          created_at?: string
          currency?: string
          details?: string | null
          exchange_rate?: number
          id?: string
          method?: string
          payment_date?: string
          payment_id?: string
          reference_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_method_entries_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_others: {
        Row: {
          amount_ves: number
          created_at: string | null
          created_by: string | null
          id: string
          invoice_number: string | null
          notes: string | null
          payment_id: string
          school_id: string
        }
        Insert: {
          amount_ves: number
          created_at?: string | null
          created_by?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          payment_id: string
          school_id: string
        }
        Update: {
          amount_ves?: number
          created_at?: string | null
          created_by?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          payment_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_others_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_plan_concepts: {
        Row: {
          amount: number
          concept_id: string
          created_at: string
          currency: string | null
          discount_type: string
          discount_value: number
          display_order: number
          due_day: number | null
          due_month: number | null
          id: string
          is_mandatory: boolean
          is_recurring: boolean
          plan_id: string
        }
        Insert: {
          amount?: number
          concept_id: string
          created_at?: string
          currency?: string | null
          discount_type?: string
          discount_value?: number
          display_order?: number
          due_day?: number | null
          due_month?: number | null
          id?: string
          is_mandatory?: boolean
          is_recurring?: boolean
          plan_id: string
        }
        Update: {
          amount?: number
          concept_id?: string
          created_at?: string
          currency?: string | null
          discount_type?: string
          discount_value?: number
          display_order?: number
          due_day?: number | null
          due_month?: number | null
          id?: string
          is_mandatory?: boolean
          is_recurring?: boolean
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_plan_concepts_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "payment_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_plan_concepts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "payment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_plans: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          school_id: string
          school_year_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          school_id: string
          school_year_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          school_id?: string
          school_year_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_plans_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_reports: {
        Row: {
          amount_reported: number
          concept_name: string
          confirmed_at: string | null
          confirmed_by: string | null
          confirmed_payment_id: string | null
          created_at: string
          currency_reported: string
          family_id: string
          id: string
          notes: string
          payer_account_email: string
          payer_account_holder: string
          payer_bank_name: string
          payer_document: string
          payer_method: string
          payer_phone: string
          payment_date: string
          plan_concept_id: string | null
          receipt_url: string
          reference_code: string
          rejection_reason: string
          reported_by: string
          school_id: string
          school_method_label: string
          school_payment_method_id: string | null
          school_year_id: string
          status: string
          student_id: string
          updated_at: string
        }
        Insert: {
          amount_reported?: number
          concept_name?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          confirmed_payment_id?: string | null
          created_at?: string
          currency_reported?: string
          family_id: string
          id?: string
          notes?: string
          payer_account_email?: string
          payer_account_holder?: string
          payer_bank_name?: string
          payer_document?: string
          payer_method?: string
          payer_phone?: string
          payment_date?: string
          plan_concept_id?: string | null
          receipt_url: string
          reference_code?: string
          rejection_reason?: string
          reported_by: string
          school_id: string
          school_method_label?: string
          school_payment_method_id?: string | null
          school_year_id: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          amount_reported?: number
          concept_name?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          confirmed_payment_id?: string | null
          created_at?: string
          currency_reported?: string
          family_id?: string
          id?: string
          notes?: string
          payer_account_email?: string
          payer_account_holder?: string
          payer_bank_name?: string
          payer_document?: string
          payer_method?: string
          payer_phone?: string
          payment_date?: string
          plan_concept_id?: string | null
          receipt_url?: string
          reference_code?: string
          rejection_reason?: string
          reported_by?: string
          school_id?: string
          school_method_label?: string
          school_payment_method_id?: string | null
          school_year_id?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_reports_confirmed_payment_id_fkey"
            columns: ["confirmed_payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reports_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reports_plan_concept_id_fkey"
            columns: ["plan_concept_id"]
            isOneToOne: false
            referencedRelation: "payment_plan_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reports_school_payment_method_id_fkey"
            columns: ["school_payment_method_id"]
            isOneToOne: false
            referencedRelation: "school_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reports_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          concept_rates: Json | null
          control_number: string
          created_at: string
          created_by: string
          family_id: string | null
          id: string
          invoice_address: string | null
          invoice_name: string | null
          invoice_number: string
          invoice_phone: string | null
          invoice_rif: string | null
          observations: string | null
          payment_date: string
          school_id: string
          school_year_id: string
          status: string
          student_id: string | null
          total_amount_ves: number
          updated_at: string
          usd_rate_estimated: number | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          concept_rates?: Json | null
          control_number?: string
          created_at?: string
          created_by: string
          family_id?: string | null
          id?: string
          invoice_address?: string | null
          invoice_name?: string | null
          invoice_number?: string
          invoice_phone?: string | null
          invoice_rif?: string | null
          observations?: string | null
          payment_date?: string
          school_id: string
          school_year_id: string
          status?: string
          student_id?: string | null
          total_amount_ves?: number
          updated_at?: string
          usd_rate_estimated?: number | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          concept_rates?: Json | null
          control_number?: string
          created_at?: string
          created_by?: string
          family_id?: string | null
          id?: string
          invoice_address?: string | null
          invoice_name?: string | null
          invoice_number?: string
          invoice_phone?: string | null
          invoice_rif?: string | null
          observations?: string | null
          payment_date?: string
          school_id?: string
          school_year_id?: string
          status?: string
          student_id?: string | null
          total_amount_ves?: number
          updated_at?: string
          usd_rate_estimated?: number | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: Json
          id: string
          payment_id: string | null
          school_id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          payment_id?: string | null
          school_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          payment_id?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_audit_log_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payroll_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_audit_log_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_beneficiaries: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          default_islr_concept_id: string | null
          document_id: string | null
          email: string | null
          fiscal_address: string | null
          full_name: string
          hire_date: string | null
          id: string
          is_active: boolean
          job_title: string | null
          monthly_hours: number | null
          notes: string | null
          payment_regime: string
          person_type: string | null
          phone: string | null
          school_id: string
          tax_id: string | null
          teacher_id: string | null
          updated_at: string
          vat_exclusion_reason: string | null
          vat_withholding_mode: string
        }
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          default_islr_concept_id?: string | null
          document_id?: string | null
          email?: string | null
          fiscal_address?: string | null
          full_name: string
          hire_date?: string | null
          id?: string
          is_active?: boolean
          job_title?: string | null
          monthly_hours?: number | null
          notes?: string | null
          payment_regime?: string
          person_type?: string | null
          phone?: string | null
          school_id: string
          tax_id?: string | null
          teacher_id?: string | null
          updated_at?: string
          vat_exclusion_reason?: string | null
          vat_withholding_mode?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          default_islr_concept_id?: string | null
          document_id?: string | null
          email?: string | null
          fiscal_address?: string | null
          full_name?: string
          hire_date?: string | null
          id?: string
          is_active?: boolean
          job_title?: string | null
          monthly_hours?: number | null
          notes?: string | null
          payment_regime?: string
          person_type?: string | null
          phone?: string | null
          school_id?: string
          tax_id?: string | null
          teacher_id?: string | null
          updated_at?: string
          vat_exclusion_reason?: string | null
          vat_withholding_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_beneficiaries_default_islr_concept_fk"
            columns: ["default_islr_concept_id"]
            isOneToOne: false
            referencedRelation: "payroll_islr_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_beneficiaries_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_beneficiaries_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_beneficiary_ari_rates: {
        Row: {
          beneficiary_id: string
          created_at: string
          created_by: string | null
          id: string
          rate_pct: number
          school_id: string
          valid_from: string
        }
        Insert: {
          beneficiary_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          rate_pct: number
          school_id: string
          valid_from: string
        }
        Update: {
          beneficiary_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          rate_pct?: number
          school_id?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_beneficiary_ari_rates_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_beneficiary_ari_rates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_beneficiary_concepts: {
        Row: {
          amount: number | null
          beneficiary_id: string
          concept_id: string
          created_at: string
          enabled: boolean
          id: string
          school_id: string
          updated_at: string
        }
        Insert: {
          amount?: number | null
          beneficiary_id: string
          concept_id: string
          created_at?: string
          enabled?: boolean
          id?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          amount?: number | null
          beneficiary_id?: string
          concept_id?: string
          created_at?: string
          enabled?: boolean
          id?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_beneficiary_concepts_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_beneficiary_concepts_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "payroll_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_beneficiary_concepts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_concepts: {
        Row: {
          concept_kind: string
          created_at: string
          currency: string
          default_amount: number
          default_categories: string[]
          id: string
          is_active: boolean
          is_base_salary: boolean
          is_contribution_base: boolean
          is_default: boolean
          is_islr_taxable: boolean
          name: string
          receipt_text: string | null
          school_id: string
          updated_at: string
        }
        Insert: {
          concept_kind?: string
          created_at?: string
          currency?: string
          default_amount?: number
          default_categories?: string[]
          id?: string
          is_active?: boolean
          is_base_salary?: boolean
          is_contribution_base?: boolean
          is_default?: boolean
          is_islr_taxable?: boolean
          name: string
          receipt_text?: string | null
          school_id: string
          updated_at?: string
        }
        Update: {
          concept_kind?: string
          created_at?: string
          currency?: string
          default_amount?: number
          default_categories?: string[]
          id?: string
          is_active?: boolean
          is_base_salary?: boolean
          is_contribution_base?: boolean
          is_default?: boolean
          is_islr_taxable?: boolean
          name?: string
          receipt_text?: string | null
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_concepts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_contribution_parameters: {
        Row: {
          created_at: string
          created_by: string | null
          faov_cap_wages: number
          faov_method: string
          faov_pct: number
          id: string
          ivss_cap_wages: number
          ivss_method: string
          ivss_pct: number
          minimum_wage_ves: number
          rpe_cap_wages: number
          rpe_method: string
          rpe_pct: number
          school_id: string
          valid_from: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          faov_cap_wages?: number
          faov_method?: string
          faov_pct?: number
          id?: string
          ivss_cap_wages?: number
          ivss_method?: string
          ivss_pct?: number
          minimum_wage_ves: number
          rpe_cap_wages?: number
          rpe_method?: string
          rpe_pct?: number
          school_id: string
          valid_from: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          faov_cap_wages?: number
          faov_method?: string
          faov_pct?: number
          id?: string
          ivss_cap_wages?: number
          ivss_method?: string
          ivss_pct?: number
          minimum_wage_ves?: number
          rpe_cap_wages?: number
          rpe_method?: string
          rpe_pct?: number
          school_id?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_contribution_parameters_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_contribution_settings: {
        Row: {
          created_at: string
          enabled: boolean
          rates_validated_at: string | null
          rates_validated_by: string | null
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          rates_validated_at?: string | null
          rates_validated_by?: string | null
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          rates_validated_at?: string | null
          rates_validated_by?: string | null
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_contribution_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_contributions: {
        Row: {
          amount: number
          amount_ves: number
          beneficiary_id: string
          cap_wages: number
          capped_base_ves: number
          created_at: string
          created_by: string | null
          id: string
          kind: string
          method: string
          minimum_wage_ves: number
          mondays: number | null
          month_base_ves: number
          month_start: string
          month_total_ves: number
          parameters_version_id: string | null
          payment_id: string
          previously_deducted_ves: number
          rate_pct: number
          school_id: string
        }
        Insert: {
          amount?: number
          amount_ves?: number
          beneficiary_id: string
          cap_wages?: number
          capped_base_ves?: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          method: string
          minimum_wage_ves?: number
          mondays?: number | null
          month_base_ves?: number
          month_start: string
          month_total_ves?: number
          parameters_version_id?: string | null
          payment_id: string
          previously_deducted_ves?: number
          rate_pct?: number
          school_id: string
        }
        Update: {
          amount?: number
          amount_ves?: number
          beneficiary_id?: string
          cap_wages?: number
          capped_base_ves?: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          method?: string
          minimum_wage_ves?: number
          mondays?: number | null
          month_base_ves?: number
          month_start?: string
          month_total_ves?: number
          parameters_version_id?: string | null
          payment_id?: string
          previously_deducted_ves?: number
          rate_pct?: number
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_contributions_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_contributions_parameters_version_id_fkey"
            columns: ["parameters_version_id"]
            isOneToOne: false
            referencedRelation: "payroll_contribution_parameters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_contributions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payroll_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_contributions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_email_log: {
        Row: {
          attachments: Json
          bcc: string[]
          beneficiary_category: string | null
          beneficiary_id: string | null
          beneficiary_name: string | null
          created_at: string
          duration_ms: number | null
          error: string | null
          html_body: string | null
          id: string
          kind: string
          metadata: Json
          payment_id: string | null
          recipients: string[]
          reference: string | null
          school_id: string
          search_text: string
          sender: string | null
          sent_by: string | null
          sent_by_name: string | null
          status: string
          subject: string
          trigger: string
          withholding_id: string | null
        }
        Insert: {
          attachments?: Json
          bcc?: string[]
          beneficiary_category?: string | null
          beneficiary_id?: string | null
          beneficiary_name?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          html_body?: string | null
          id?: string
          kind: string
          metadata?: Json
          payment_id?: string | null
          recipients?: string[]
          reference?: string | null
          school_id: string
          search_text?: string
          sender?: string | null
          sent_by?: string | null
          sent_by_name?: string | null
          status: string
          subject?: string
          trigger?: string
          withholding_id?: string | null
        }
        Update: {
          attachments?: Json
          bcc?: string[]
          beneficiary_category?: string | null
          beneficiary_id?: string | null
          beneficiary_name?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          html_body?: string | null
          id?: string
          kind?: string
          metadata?: Json
          payment_id?: string | null
          recipients?: string[]
          reference?: string | null
          school_id?: string
          search_text?: string
          sender?: string | null
          sent_by?: string | null
          sent_by_name?: string | null
          status?: string
          subject?: string
          trigger?: string
          withholding_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_email_log_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_email_log_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payroll_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_email_log_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_email_log_withholding_id_fkey"
            columns: ["withholding_id"]
            isOneToOne: false
            referencedRelation: "payroll_withholdings"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_islr_concepts: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          school_id: string
          seniat_code: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          school_id: string
          seniat_code?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          school_id?: string
          seniat_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_islr_concepts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_islr_rate_versions: {
        Row: {
          base_pct: number
          concept_id: string
          created_at: string
          created_by: string | null
          id: string
          minimum_amount: number
          minimum_mode: string
          person_type: string
          rate_pct: number
          school_id: string
          subtrahend_amount: number
          subtrahend_mode: string
          valid_from: string
        }
        Insert: {
          base_pct?: number
          concept_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          minimum_amount?: number
          minimum_mode?: string
          person_type: string
          rate_pct: number
          school_id: string
          subtrahend_amount?: number
          subtrahend_mode?: string
          valid_from: string
        }
        Update: {
          base_pct?: number
          concept_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          minimum_amount?: number
          minimum_mode?: string
          person_type?: string
          rate_pct?: number
          school_id?: string
          subtrahend_amount?: number
          subtrahend_mode?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_islr_rate_versions_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "payroll_islr_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_islr_rate_versions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_payment_items: {
        Row: {
          amount: number
          amount_ves: number | null
          concept_id: string | null
          concept_kind: string
          contribution_id: string | null
          created_at: string
          description: string | null
          id: string
          payment_id: string
          receipt_text: string | null
          unpaid_hours: number | null
          withholding_id: string | null
        }
        Insert: {
          amount?: number
          amount_ves?: number | null
          concept_id?: string | null
          concept_kind?: string
          contribution_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          payment_id: string
          receipt_text?: string | null
          unpaid_hours?: number | null
          withholding_id?: string | null
        }
        Update: {
          amount?: number
          amount_ves?: number | null
          concept_id?: string | null
          concept_kind?: string
          contribution_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          payment_id?: string
          receipt_text?: string | null
          unpaid_hours?: number | null
          withholding_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_payment_items_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "payroll_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_payment_items_contribution_fk"
            columns: ["contribution_id"]
            isOneToOne: false
            referencedRelation: "payroll_contributions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_payment_items_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payroll_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_payment_items_withholding_fk"
            columns: ["withholding_id"]
            isOneToOne: false
            referencedRelation: "payroll_withholdings"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_payment_methods: {
        Row: {
          beneficiary_id: string
          config: Json
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          label: string | null
          method_type: string
          school_id: string
          updated_at: string
        }
        Insert: {
          beneficiary_id: string
          config?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          label?: string | null
          method_type?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          beneficiary_id?: string
          config?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          label?: string | null
          method_type?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_payment_methods_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_payment_methods_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_payments: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          beneficiary_id: string
          created_at: string
          created_by: string
          currency: string
          deductions_amount: number
          exchange_rate: number
          gross_amount: number
          id: string
          month_base_payment_ids: string[] | null
          net_amount: number
          net_amount_ves: number
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          payment_date: string | null
          payment_kind: string
          payment_method_id: string | null
          payment_reference: string | null
          period_id: string
          school_id: string
          status: string
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          beneficiary_id: string
          created_at?: string
          created_by: string
          currency?: string
          deductions_amount?: number
          exchange_rate?: number
          gross_amount?: number
          id?: string
          month_base_payment_ids?: string[] | null
          net_amount?: number
          net_amount_ves?: number
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_date?: string | null
          payment_kind?: string
          payment_method_id?: string | null
          payment_reference?: string | null
          period_id: string
          school_id: string
          status?: string
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          beneficiary_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          deductions_amount?: number
          exchange_rate?: number
          gross_amount?: number
          id?: string
          month_base_payment_ids?: string[] | null
          net_amount?: number
          net_amount_ves?: number
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_date?: string | null
          payment_kind?: string
          payment_method_id?: string | null
          payment_reference?: string | null
          period_id?: string
          school_id?: string
          status?: string
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_payments_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_payments_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payroll_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_payments_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "payroll_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_payments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_periods: {
        Row: {
          apply_deductions: boolean
          created_at: string
          end_date: string
          id: string
          name: string
          period_type: string
          school_id: string
          school_year_id: string | null
          start_date: string
          status: string
          updated_at: string
        }
        Insert: {
          apply_deductions?: boolean
          created_at?: string
          end_date: string
          id?: string
          name: string
          period_type?: string
          school_id: string
          school_year_id?: string | null
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          apply_deductions?: boolean
          created_at?: string
          end_date?: string
          id?: string
          name?: string
          period_type?: string
          school_id?: string
          school_year_id?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_periods_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_periods_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_purchase_documents: {
        Row: {
          beneficiary_id: string
          control_number: string
          created_at: string
          document_number: string
          document_type: string
          exempt_amount: number
          id: string
          is_non_compliant: boolean
          is_petty_cash: boolean
          is_vat_not_itemized: boolean
          is_voided: boolean
          islr_concept_id: string | null
          issue_date: string
          payment_id: string
          school_id: string
          taxable_base: number
          total_amount: number
          vat_amount: number
          vat_rate_pct: number
        }
        Insert: {
          beneficiary_id: string
          control_number: string
          created_at?: string
          document_number: string
          document_type?: string
          exempt_amount?: number
          id?: string
          is_non_compliant?: boolean
          is_petty_cash?: boolean
          is_vat_not_itemized?: boolean
          is_voided?: boolean
          islr_concept_id?: string | null
          issue_date: string
          payment_id: string
          school_id: string
          taxable_base?: number
          total_amount?: number
          vat_amount?: number
          vat_rate_pct?: number
        }
        Update: {
          beneficiary_id?: string
          control_number?: string
          created_at?: string
          document_number?: string
          document_type?: string
          exempt_amount?: number
          id?: string
          is_non_compliant?: boolean
          is_petty_cash?: boolean
          is_vat_not_itemized?: boolean
          is_voided?: boolean
          islr_concept_id?: string | null
          issue_date?: string
          payment_id?: string
          school_id?: string
          taxable_base?: number
          total_amount?: number
          vat_amount?: number
          vat_rate_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "payroll_purchase_documents_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_purchase_documents_islr_concept_id_fkey"
            columns: ["islr_concept_id"]
            isOneToOne: false
            referencedRelation: "payroll_islr_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_purchase_documents_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payroll_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_purchase_documents_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_settings: {
        Row: {
          created_at: string
          rounding_mode: string
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          rounding_mode?: string
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          rounding_mode?: string
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_tax_parameters: {
        Row: {
          created_at: string
          created_by: string | null
          default_vat_rate_pct: number
          id: string
          petty_cash_ut_limit: number
          school_id: string
          tax_unit_value: number
          valid_from: string
          vat_full_pct: number
          vat_standard_pct: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          default_vat_rate_pct?: number
          id?: string
          petty_cash_ut_limit?: number
          school_id: string
          tax_unit_value: number
          valid_from: string
          vat_full_pct?: number
          vat_standard_pct?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          default_vat_rate_pct?: number
          id?: string
          petty_cash_ut_limit?: number
          school_id?: string
          tax_unit_value?: number
          valid_from?: string
          vat_full_pct?: number
          vat_standard_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "payroll_tax_parameters_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_tax_settings: {
        Row: {
          created_at: string
          islr_agent_enabled: boolean
          next_islr_voucher_seq: number
          next_vat_voucher_seq: number
          rates_validated_at: string | null
          rates_validated_by: string | null
          school_id: string
          signature_stamp_url: string | null
          updated_at: string
          vat_agent_enabled: boolean
        }
        Insert: {
          created_at?: string
          islr_agent_enabled?: boolean
          next_islr_voucher_seq?: number
          next_vat_voucher_seq?: number
          rates_validated_at?: string | null
          rates_validated_by?: string | null
          school_id: string
          signature_stamp_url?: string | null
          updated_at?: string
          vat_agent_enabled?: boolean
        }
        Update: {
          created_at?: string
          islr_agent_enabled?: boolean
          next_islr_voucher_seq?: number
          next_vat_voucher_seq?: number
          rates_validated_at?: string | null
          rates_validated_by?: string | null
          school_id?: string
          signature_stamp_url?: string | null
          updated_at?: string
          vat_agent_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "payroll_tax_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_withholdings: {
        Row: {
          agent_snapshot: Json
          ari_rate_id: string | null
          base_pct: number
          base_ves: number
          beneficiary_id: string
          beneficiary_snapshot: Json
          created_at: string
          created_by: string | null
          declaration_ref: string | null
          declared_at: string | null
          delivered_at: string | null
          document_id: string | null
          exchange_rate: number
          fiscal_period_end: string | null
          fiscal_period_start: string | null
          id: string
          is_override: boolean
          islr_concept_id: string | null
          islr_concept_name: string | null
          islr_rate_version_id: string | null
          islr_seniat_code: string | null
          issued_at: string | null
          minimum_ves: number
          no_withholding_reason: string | null
          override_reason: string | null
          parameters_version_id: string | null
          payment_id: string
          person_type: string | null
          rate_pct: number
          remittance_ref: string | null
          remitted_at: string | null
          requested_voucher_number: string | null
          school_id: string
          source: string
          status: string
          subtrahend_ves: number
          tax_amount_ves: number
          tax_type: string
          tax_unit_value: number | null
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
          voucher_number: string | null
          withheld_amount: number
          withheld_ves: number
        }
        Insert: {
          agent_snapshot?: Json
          ari_rate_id?: string | null
          base_pct?: number
          base_ves?: number
          beneficiary_id: string
          beneficiary_snapshot?: Json
          created_at?: string
          created_by?: string | null
          declaration_ref?: string | null
          declared_at?: string | null
          delivered_at?: string | null
          document_id?: string | null
          exchange_rate?: number
          fiscal_period_end?: string | null
          fiscal_period_start?: string | null
          id?: string
          is_override?: boolean
          islr_concept_id?: string | null
          islr_concept_name?: string | null
          islr_rate_version_id?: string | null
          islr_seniat_code?: string | null
          issued_at?: string | null
          minimum_ves?: number
          no_withholding_reason?: string | null
          override_reason?: string | null
          parameters_version_id?: string | null
          payment_id: string
          person_type?: string | null
          rate_pct?: number
          remittance_ref?: string | null
          remitted_at?: string | null
          requested_voucher_number?: string | null
          school_id: string
          source: string
          status?: string
          subtrahend_ves?: number
          tax_amount_ves?: number
          tax_type: string
          tax_unit_value?: number | null
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
          voucher_number?: string | null
          withheld_amount?: number
          withheld_ves?: number
        }
        Update: {
          agent_snapshot?: Json
          ari_rate_id?: string | null
          base_pct?: number
          base_ves?: number
          beneficiary_id?: string
          beneficiary_snapshot?: Json
          created_at?: string
          created_by?: string | null
          declaration_ref?: string | null
          declared_at?: string | null
          delivered_at?: string | null
          document_id?: string | null
          exchange_rate?: number
          fiscal_period_end?: string | null
          fiscal_period_start?: string | null
          id?: string
          is_override?: boolean
          islr_concept_id?: string | null
          islr_concept_name?: string | null
          islr_rate_version_id?: string | null
          islr_seniat_code?: string | null
          issued_at?: string | null
          minimum_ves?: number
          no_withholding_reason?: string | null
          override_reason?: string | null
          parameters_version_id?: string | null
          payment_id?: string
          person_type?: string | null
          rate_pct?: number
          remittance_ref?: string | null
          remitted_at?: string | null
          requested_voucher_number?: string | null
          school_id?: string
          source?: string
          status?: string
          subtrahend_ves?: number
          tax_amount_ves?: number
          tax_type?: string
          tax_unit_value?: number | null
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
          voucher_number?: string | null
          withheld_amount?: number
          withheld_ves?: number
        }
        Relationships: [
          {
            foreignKeyName: "payroll_withholdings_ari_rate_id_fkey"
            columns: ["ari_rate_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiary_ari_rates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_withholdings_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "payroll_beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_withholdings_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "payroll_purchase_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_withholdings_islr_concept_id_fkey"
            columns: ["islr_concept_id"]
            isOneToOne: false
            referencedRelation: "payroll_islr_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_withholdings_islr_rate_version_id_fkey"
            columns: ["islr_rate_version_id"]
            isOneToOne: false
            referencedRelation: "payroll_islr_rate_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_withholdings_parameters_version_id_fkey"
            columns: ["parameters_version_id"]
            isOneToOne: false
            referencedRelation: "payroll_tax_parameters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_withholdings_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payroll_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_withholdings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      permission_keys: {
        Row: {
          display_order: number
          key: string
          label: string
          module: string
          supports_scope: boolean
        }
        Insert: {
          display_order?: number
          key: string
          label: string
          module: string
          supports_scope?: boolean
        }
        Update: {
          display_order?: number
          key?: string
          label?: string
          module?: string
          supports_scope?: boolean
        }
        Relationships: []
      }
      permission_profile_items: {
        Row: {
          created_at: string
          id: string
          permission_key: string
          profile_id: string
          scope: Json | null
        }
        Insert: {
          created_at?: string
          id?: string
          permission_key: string
          profile_id: string
          scope?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          permission_key?: string
          profile_id?: string
          scope?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "permission_profile_items_permission_key_fkey"
            columns: ["permission_key"]
            isOneToOne: false
            referencedRelation: "permission_keys"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "permission_profile_items_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "permission_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      permission_profiles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "permission_profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      planilla_general_config: {
        Row: {
          created_at: string
          education_codes: Json
          footer_config: Json
          grade_certificate_config: Json
          header_config: Json
          id: string
          planilla_title: string
          rfre_config: Json
          sabana_display_config: Json
          school_header: Json
          school_id: string
          signature_lines: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          education_codes?: Json
          footer_config?: Json
          grade_certificate_config?: Json
          header_config?: Json
          id?: string
          planilla_title?: string
          rfre_config?: Json
          sabana_display_config?: Json
          school_header?: Json
          school_id: string
          signature_lines?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          education_codes?: Json
          footer_config?: Json
          grade_certificate_config?: Json
          header_config?: Json
          id?: string
          planilla_title?: string
          rfre_config?: Json
          sabana_display_config?: Json
          school_header?: Json
          school_id?: string
          signature_lines?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "planilla_general_config_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      planilla_signature_blocks: {
        Row: {
          created_at: string
          display_order: number
          id: string
          name: string
          school_id: string
          signature_lines: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          name: string
          school_id: string
          signature_lines?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          school_id?: string
          signature_lines?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "planilla_signature_blocks_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      preschool_component_indicators: {
        Row: {
          component_id: string
          created_at: string
          description: string
          display_order: number
          id: string
          school_id: string
          updated_at: string
        }
        Insert: {
          component_id: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          component_id?: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "preschool_component_indicators_component_id_fkey"
            columns: ["component_id"]
            isOneToOne: false
            referencedRelation: "preschool_indicator_components"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preschool_component_indicators_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      preschool_final_indicator_grades: {
        Row: {
          assignment_id: string
          created_at: string | null
          id: string
          indicator_id: string
          momento: number
          scale_id: string | null
          school_id: string
          student_id: string
          updated_at: string | null
        }
        Insert: {
          assignment_id: string
          created_at?: string | null
          id?: string
          indicator_id: string
          momento: number
          scale_id?: string | null
          school_id: string
          student_id: string
          updated_at?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          id?: string
          indicator_id?: string
          momento?: number
          scale_id?: string | null
          school_id?: string
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "preschool_final_indicator_grades_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preschool_final_indicator_grades_indicator_id_fkey"
            columns: ["indicator_id"]
            isOneToOne: false
            referencedRelation: "preschool_component_indicators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preschool_final_indicator_grades_scale_id_fkey"
            columns: ["scale_id"]
            isOneToOne: false
            referencedRelation: "preschool_grading_scales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preschool_final_indicator_grades_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preschool_final_indicator_grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      preschool_final_reports: {
        Row: {
          absence_count: number | null
          assignment_id: string
          attendance_count: number | null
          created_at: string | null
          descriptive_report: string | null
          final_status: string | null
          id: string
          literal: string | null
          momento: number
          project_name: string | null
          school_id: string
          student_id: string
          updated_at: string | null
        }
        Insert: {
          absence_count?: number | null
          assignment_id: string
          attendance_count?: number | null
          created_at?: string | null
          descriptive_report?: string | null
          final_status?: string | null
          id?: string
          literal?: string | null
          momento?: number
          project_name?: string | null
          school_id: string
          student_id: string
          updated_at?: string | null
        }
        Update: {
          absence_count?: number | null
          assignment_id?: string
          attendance_count?: number | null
          created_at?: string | null
          descriptive_report?: string | null
          final_status?: string | null
          id?: string
          literal?: string | null
          momento?: number
          project_name?: string | null
          school_id?: string
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "preschool_final_reports_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preschool_final_reports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preschool_final_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      preschool_grading_scales: {
        Row: {
          abbreviation: string
          created_at: string
          description: string
          display_order: number
          id: string
          school_id: string
          updated_at: string
        }
        Insert: {
          abbreviation: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          abbreviation?: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "preschool_grading_scales_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      preschool_indicator_components: {
        Row: {
          created_at: string
          display_order: number
          id: string
          level: string
          momento: string
          name: string
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          level: string
          momento: string
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          level?: string
          momento?: string
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "preschool_indicator_components_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      primary_final_indicator_grades: {
        Row: {
          assignment_id: string
          created_at: string | null
          id: string
          indicator_id: string
          momento: number
          scale_id: string | null
          school_id: string
          student_id: string
          updated_at: string | null
        }
        Insert: {
          assignment_id: string
          created_at?: string | null
          id?: string
          indicator_id: string
          momento: number
          scale_id?: string | null
          school_id: string
          student_id: string
          updated_at?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          id?: string
          indicator_id?: string
          momento?: number
          scale_id?: string | null
          school_id?: string
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "primary_final_indicator_grades_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "primary_final_indicator_grades_indicator_id_fkey"
            columns: ["indicator_id"]
            isOneToOne: false
            referencedRelation: "primary_grade_indicators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "primary_final_indicator_grades_scale_id_fkey"
            columns: ["scale_id"]
            isOneToOne: false
            referencedRelation: "primary_grading_scales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "primary_final_indicator_grades_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "primary_final_indicator_grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      primary_final_reports: {
        Row: {
          absence_count: number | null
          assignment_id: string
          attendance_count: number | null
          created_at: string | null
          descriptive_report: string | null
          final_status: string | null
          id: string
          literal: string | null
          literal_numerico: number | null
          momento: number
          project_name: string | null
          school_id: string
          student_id: string
          updated_at: string | null
        }
        Insert: {
          absence_count?: number | null
          assignment_id: string
          attendance_count?: number | null
          created_at?: string | null
          descriptive_report?: string | null
          final_status?: string | null
          id?: string
          literal?: string | null
          literal_numerico?: number | null
          momento?: number
          project_name?: string | null
          school_id: string
          student_id: string
          updated_at?: string | null
        }
        Update: {
          absence_count?: number | null
          assignment_id?: string
          attendance_count?: number | null
          created_at?: string | null
          descriptive_report?: string | null
          final_status?: string | null
          id?: string
          literal?: string | null
          literal_numerico?: number | null
          momento?: number
          project_name?: string | null
          school_id?: string
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "primary_final_reports_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "primary_final_reports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "primary_final_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      primary_grade_indicators: {
        Row: {
          area_id: string | null
          area_name: string
          created_at: string
          description: string
          display_order: number
          grade_level: string
          id: string
          school_id: string
          updated_at: string
        }
        Insert: {
          area_id?: string | null
          area_name: string
          created_at?: string
          description?: string
          display_order?: number
          grade_level: string
          id?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          area_id?: string | null
          area_name?: string
          created_at?: string
          description?: string
          display_order?: number
          grade_level?: string
          id?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "primary_grade_indicators_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "primary_indicator_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "primary_grade_indicators_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      primary_grading_scales: {
        Row: {
          abbreviation: string
          created_at: string
          description: string
          display_order: number
          id: string
          school_id: string
          updated_at: string
        }
        Insert: {
          abbreviation: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          abbreviation?: string
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "primary_grading_scales_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      primary_indicator_areas: {
        Row: {
          created_at: string
          display_order: number
          grade_level: string
          id: string
          name: string
          school_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          grade_level: string
          id?: string
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          grade_level?: string
          id?: string
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "primary_indicator_areas_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          last_login_at: string | null
          login_count: number
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          last_login_at?: string | null
          login_count?: number
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          last_login_at?: string | null
          login_count?: number
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      representatives: {
        Row: {
          created_at: string
          document_id: string | null
          email: string | null
          family_id: string
          form_data: Json | null
          id: string
          is_primary: boolean
          phone: string | null
          photo_url: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          document_id?: string | null
          email?: string | null
          family_id: string
          form_data?: Json | null
          id?: string
          is_primary?: boolean
          phone?: string | null
          photo_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          document_id?: string | null
          email?: string | null
          family_id?: string
          form_data?: Json | null
          id?: string
          is_primary?: boolean
          phone?: string | null
          photo_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "representatives_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      resumen_final_config: {
        Row: {
          cedula_profesor: string
          created_at: string
          fecha_remision: string | null
          id: string
          nombre_profesor: string
          numero_registro: string
          observaciones: string
          parte: number
          school_id: string
          school_year_id: string
          section_id: string
          tipo_planilla: string
          updated_at: string
        }
        Insert: {
          cedula_profesor?: string
          created_at?: string
          fecha_remision?: string | null
          id?: string
          nombre_profesor?: string
          numero_registro?: string
          observaciones?: string
          parte?: number
          school_id: string
          school_year_id: string
          section_id: string
          tipo_planilla?: string
          updated_at?: string
        }
        Update: {
          cedula_profesor?: string
          created_at?: string
          fecha_remision?: string | null
          id?: string
          nombre_profesor?: string
          numero_registro?: string
          observaciones?: string
          parte?: number
          school_id?: string
          school_year_id?: string
          section_id?: string
          tipo_planilla?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resumen_final_config_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumen_final_config_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumen_final_config_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
        ]
      }
      resumen_final_subject_overrides: {
        Row: {
          created_at: string
          custom_abbreviation: string | null
          custom_name: string | null
          id: string
          planilla_type: string
          school_id: string
          school_year_id: string
          subject_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          custom_abbreviation?: string | null
          custom_name?: string | null
          id?: string
          planilla_type: string
          school_id: string
          school_year_id: string
          subject_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_abbreviation?: string | null
          custom_name?: string | null
          id?: string
          planilla_type?: string
          school_id?: string
          school_year_id?: string
          subject_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resumen_final_subject_overrides_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumen_final_subject_overrides_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumen_final_subject_overrides_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "school_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      school_modules: {
        Row: {
          created_at: string
          enabled: boolean
          expires_at: string | null
          module_key: string
          school_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          expires_at?: string | null
          module_key: string
          school_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          enabled?: boolean
          expires_at?: string | null
          module_key?: string
          school_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_modules_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_payment_methods: {
        Row: {
          config: Json
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          label: string
          method_type: string
          school_id: string
        }
        Insert: {
          config?: Json
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          label: string
          method_type: string
          school_id: string
        }
        Update: {
          config?: Json
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          label?: string
          method_type?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_payment_methods_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_payment_settings: {
        Row: {
          billing_mode: string
          created_at: string
          school_id: string
          updated_at: string
        }
        Insert: {
          billing_mode?: string
          created_at?: string
          school_id: string
          updated_at?: string
        }
        Update: {
          billing_mode?: string
          created_at?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_payment_settings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: true
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_subjects: {
        Row: {
          abbreviation: string
          created_at: string
          display_order: number
          evaluation_type: string
          id: string
          is_suspended: boolean
          name: string
          school_id: string
          show_in_planilla: boolean
          show_in_report_card: boolean
          subject_type: string
          updated_at: string
        }
        Insert: {
          abbreviation?: string
          created_at?: string
          display_order?: number
          evaluation_type?: string
          id?: string
          is_suspended?: boolean
          name: string
          school_id: string
          show_in_planilla?: boolean
          show_in_report_card?: boolean
          subject_type?: string
          updated_at?: string
        }
        Update: {
          abbreviation?: string
          created_at?: string
          display_order?: number
          evaluation_type?: string
          id?: string
          is_suspended?: boolean
          name?: string
          school_id?: string
          show_in_planilla?: boolean
          show_in_report_card?: boolean
          subject_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_subjects_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_user_profiles: {
        Row: {
          created_at: string
          profile_id: string
          school_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          profile_id: string
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          profile_id?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_user_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "permission_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_user_profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_years: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          school_id: string
          updated_at: string
          year_range: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          school_id: string
          updated_at?: string
          year_range: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          school_id?: string
          updated_at?: string
          year_range?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_years_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          address: string
          city_id: string | null
          created_at: string
          created_by: string | null
          dea_code: string
          email: string
          fax: string | null
          id: string
          institution_type: Database["public"]["Enums"]["institution_type"]
          logo_url: string | null
          municipality_id: string | null
          name: string
          parish_id: string | null
          phone: string
          rif: string
          send_family_welcome_email: boolean
          state_id: string | null
          statistical_code: string
          updated_at: string
          url: string | null
        }
        Insert: {
          address: string
          city_id?: string | null
          created_at?: string
          created_by?: string | null
          dea_code: string
          email: string
          fax?: string | null
          id?: string
          institution_type?: Database["public"]["Enums"]["institution_type"]
          logo_url?: string | null
          municipality_id?: string | null
          name: string
          parish_id?: string | null
          phone: string
          rif: string
          send_family_welcome_email?: boolean
          state_id?: string | null
          statistical_code: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          address?: string
          city_id?: string | null
          created_at?: string
          created_by?: string | null
          dea_code?: string
          email?: string
          fax?: string | null
          id?: string
          institution_type?: Database["public"]["Enums"]["institution_type"]
          logo_url?: string | null
          municipality_id?: string | null
          name?: string
          parish_id?: string | null
          phone?: string
          rif?: string
          send_family_welcome_email?: boolean
          state_id?: string | null
          statistical_code?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schools_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schools_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "municipalities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schools_parish_id_fkey"
            columns: ["parish_id"]
            isOneToOne: false
            referencedRelation: "parishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schools_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      sections: {
        Row: {
          created_at: string
          grade_level: Database["public"]["Enums"]["grade_level"]
          id: string
          is_technical: boolean
          name: string
          school_id: string
          technical_specialty: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          grade_level: Database["public"]["Enums"]["grade_level"]
          id?: string
          is_technical?: boolean
          name: string
          school_id: string
          technical_specialty?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          grade_level?: Database["public"]["Enums"]["grade_level"]
          id?: string
          is_technical?: boolean
          name?: string
          school_id?: string
          technical_specialty?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sections_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      states: {
        Row: {
          acronym: string
          created_at: string
          id: string
          legacy_id: number | null
          name: string
        }
        Insert: {
          acronym?: string
          created_at?: string
          id?: string
          legacy_id?: number | null
          name: string
        }
        Update: {
          acronym?: string
          created_at?: string
          id?: string
          legacy_id?: number | null
          name?: string
        }
        Relationships: []
      }
      student_concept_balances: {
        Row: {
          balance: number
          currency: string
          exchange_rate_snapshot: number
          id: string
          last_payment_date: string | null
          original_amount: number | null
          paid_amount: number
          plan_concept_id: string
          school_id: string
          school_year_id: string
          status: string
          student_id: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          balance?: number
          currency?: string
          exchange_rate_snapshot?: number
          id?: string
          last_payment_date?: string | null
          original_amount?: number | null
          paid_amount?: number
          plan_concept_id: string
          school_id: string
          school_year_id: string
          status?: string
          student_id: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          balance?: number
          currency?: string
          exchange_rate_snapshot?: number
          id?: string
          last_payment_date?: string | null
          original_amount?: number | null
          paid_amount?: number
          plan_concept_id?: string
          school_id?: string
          school_year_id?: string
          status?: string
          student_id?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_concept_balances_plan_concept_id_fkey"
            columns: ["plan_concept_id"]
            isOneToOne: false
            referencedRelation: "payment_plan_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_concept_balances_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_concept_balances_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_concept_balances_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_diagnoses: {
        Row: {
          assignment_id: string
          created_at: string
          id: string
          improvements: string
          school_id: string
          strengths: string
          student_id: string
          updated_at: string
          updated_by: string | null
          weaknesses: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          id?: string
          improvements?: string
          school_id: string
          strengths?: string
          student_id: string
          updated_at?: string
          updated_by?: string | null
          weaknesses?: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          id?: string
          improvements?: string
          school_id?: string
          strengths?: string
          student_id?: string
          updated_at?: string
          updated_by?: string | null
          weaknesses?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_diagnoses_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_diagnoses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_diagnoses_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_grade_access: {
        Row: {
          created_at: string
          is_blocked: boolean
          reason: string | null
          school_id: string
          student_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          is_blocked?: boolean
          reason?: string | null
          school_id: string
          student_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          is_blocked?: boolean
          reason?: string | null
          school_id?: string
          student_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_grade_access_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_grade_access_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_grades: {
        Row: {
          assignment_id: string
          created_at: string
          evaluation_plan_item_id: string
          grade_value: string | null
          id: string
          school_id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          evaluation_plan_item_id: string
          grade_value?: string | null
          id?: string
          school_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          evaluation_plan_item_id?: string
          grade_value?: string | null
          id?: string
          school_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_grades_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "subject_teacher_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_grades_evaluation_plan_item_id_fkey"
            columns: ["evaluation_plan_item_id"]
            isOneToOne: false
            referencedRelation: "evaluation_plan_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_grades_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_payment_plans: {
        Row: {
          assigned_at: string
          created_at: string
          id: string
          plan_id: string
          school_id: string
          school_year_id: string
          student_id: string
        }
        Insert: {
          assigned_at?: string
          created_at?: string
          id?: string
          plan_id: string
          school_id: string
          school_year_id: string
          student_id: string
        }
        Update: {
          assigned_at?: string
          created_at?: string
          id?: string
          plan_id?: string
          school_id?: string
          school_year_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_payment_plans_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "payment_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_payment_plans_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_payment_plans_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_payment_plans_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_schools: {
        Row: {
          created_at: string
          id: string
          school_id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          school_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_schools_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_schools_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          birth_date: string | null
          created_at: string
          document_id: string | null
          family_id: string
          form_data: Json | null
          id: string
          photo_url: string | null
          sex: Database["public"]["Enums"]["student_sex"] | null
          status: Database["public"]["Enums"]["student_status"]
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          created_at?: string
          document_id?: string | null
          family_id: string
          form_data?: Json | null
          id?: string
          photo_url?: string | null
          sex?: Database["public"]["Enums"]["student_sex"] | null
          status?: Database["public"]["Enums"]["student_status"]
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          document_id?: string | null
          family_id?: string
          form_data?: Json | null
          id?: string
          photo_url?: string | null
          sex?: Database["public"]["Enums"]["student_sex"] | null
          status?: Database["public"]["Enums"]["student_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_teacher_assignments: {
        Row: {
          created_at: string
          id: string
          is_main_report: boolean
          is_suspended: boolean
          report_title: string | null
          school_id: string
          school_year_id: string
          section_id: string | null
          subject_id: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_main_report?: boolean
          is_suspended?: boolean
          report_title?: string | null
          school_id: string
          school_year_id: string
          section_id?: string | null
          subject_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_main_report?: boolean
          is_suspended?: boolean
          report_title?: string | null
          school_id?: string
          school_year_id?: string
          section_id?: string | null
          subject_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subject_teacher_assignments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_teacher_assignments_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_teacher_assignments_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_teacher_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "school_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_teacher_assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_signatures: {
        Row: {
          cargo: string
          cedula: string
          created_at: string
          firma_url: string
          is_active: boolean
          nombre: string
          school_id: string
          sello_url: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          cargo?: string
          cedula?: string
          created_at?: string
          firma_url?: string
          is_active?: boolean
          nombre?: string
          school_id: string
          sello_url?: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          cargo?: string
          cedula?: string
          created_at?: string
          firma_url?: string
          is_active?: boolean
          nombre?: string
          school_id?: string
          sello_url?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_signatures_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_signatures_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: true
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teachers: {
        Row: {
          created_at: string
          document_id: string | null
          email: string | null
          form_data: Json | null
          id: string
          is_suspended: boolean
          phone: string | null
          photo_url: string | null
          school_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          document_id?: string | null
          email?: string | null
          form_data?: Json | null
          id?: string
          is_suspended?: boolean
          phone?: string | null
          photo_url?: string | null
          school_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          document_id?: string | null
          email?: string | null
          form_data?: Json | null
          id?: string
          is_suspended?: boolean
          phone?: string | null
          photo_url?: string | null
          school_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teachers_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          is_owner: boolean
          role: Database["public"]["Enums"]["app_role"]
          school_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_owner?: boolean
          role: Database["public"]["Enums"]["app_role"]
          school_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_owner?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          school_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _moroso_balance_lines: {
        Args: { _school_id: string; _school_year_id: string }
        Returns: {
          balance: number
          concept_name: string
          due_day: number
          due_month: number
          is_recurring: boolean
          plan_concept_id: string
          student_id: string
        }[]
      }
      admin_school_owner_contacts: {
        Args: never
        Returns: {
          email: string
          full_name: string
          school_id: string
          user_id: string
        }[]
      }
      algorithm_sign: {
        Args: { algorithm: string; secret: string; signables: string }
        Returns: string
      }
      copy_payment_concepts_to_year: {
        Args: {
          _concept_ids?: string[]
          _from_year_id: string
          _school_id: string
          _to_year_id: string
        }
        Returns: number
      }
      copy_payment_plans_to_year: {
        Args: {
          _from_year_id: string
          _plan_ids?: string[]
          _school_id: string
          _to_year_id: string
        }
        Returns: number
      }
      create_missing_student_concept_balances_for_assignment: {
        Args: { _student_payment_plan_id: string }
        Returns: undefined
      }
      delete_payroll_payment: {
        Args: { _confirmation: string; _payment_id: string }
        Returns: undefined
      }
      edit_payroll_payment: {
        Args: { _payload: Json; _payment_id: string }
        Returns: undefined
      }
      create_missing_student_concept_balances_for_plan_concept: {
        Args: { _plan_concept_id: string }
        Returns: undefined
      }
      discounted_plan_concept_amount: {
        Args: {
          _amount: number
          _discount_type: string
          _discount_value: number
        }
        Returns: number
      }
      ensure_payment_concept_in_year: {
        Args: { _concept_id: string; _to_year_id: string }
        Returns: string
      }
      ensure_payroll_tax_defaults: {
        Args: { _school_id: string }
        Returns: undefined
      }
      get_all_balances_for_family: {
        Args: {
          _family_id: string
          _school_id: string
          _school_year_id: string
        }
        Returns: {
          balance_json: Json
          balance_ves_today: number
          concept_currency: string
          is_overdue: boolean
          rate_to_ves_today: number
          rate_updated_at: string
          remaining_original_amount: number
        }[]
      }
      get_teacher_attendance_summary: {
        Args: { p_school_year_id: string }
        Returns: Json
      }
      get_my_context: { Args: never; Returns: Json }
      get_enrollment_answer_breakdown: {
        Args: { p_school_id: string; p_school_year_id: string }
        Returns: {
          answer: string
          field_name: string
          section_id: string
          sex: Database["public"]["Enums"]["student_sex"]
          total: number
        }[]
      }
      get_enrollment_demographics: {
        Args: { p_school_id: string; p_school_year_id: string }
        Returns: {
          age: number
          document_kind: string
          section_id: string
          sex: Database["public"]["Enums"]["student_sex"]
          total: number
        }[]
      }
      get_delinquent_balances_for_family: {
        Args: {
          _family_id: string
          _school_id: string
          _school_year_id: string
        }
        Returns: {
          balance_json: Json
          balance_ves_today: number
          concept_currency: string
          rate_to_ves_today: number
          rate_updated_at: string
          remaining_original_amount: number
        }[]
      }
      get_delinquent_families: {
        Args: { _school_id: string; _school_year_id: string }
        Returns: {
          family_id: string
          family_user_id: string
          father_last_name: string
          mother_last_name: string
          students: Json
          total_owed: number
        }[]
      }
      get_delinquent_students: {
        Args: { _school_id: string; _school_year_id: string }
        Returns: {
          concepts: Json
          student_id: string
          total_owed: number
        }[]
      }
      get_family_credit_balance: {
        Args: { _family_id: string }
        Returns: number
      }
      has_permission: {
        Args: { _key: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: never; Returns: boolean }
      is_school_family: { Args: { _school_id: string }; Returns: boolean }
      is_school_owner: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      is_school_staff: { Args: { _school_id: string }; Returns: boolean }
      is_school_staff_or_teacher: {
        Args: { _school_id: string }
        Returns: boolean
      }
      is_school_teacher: { Args: { _school_id: string }; Returns: boolean }
      mark_payroll_payment_paid: {
        Args: {
          _payment_date?: string
          _payment_id: string
          _reference: string
        }
        Returns: undefined
      }
      move_representative_to_family: {
        Args: { _representative_id: string; _target_family_id: string }
        Returns: undefined
      }
      move_student_to_family: {
        Args: { _student_id: string; _target_family_id: string }
        Returns: undefined
      }
      payroll_can: {
        Args: { _key: string; _school_id: string }
        Returns: boolean
      }
      payroll_jsonb_uuid_array: { Args: { _value: Json }; Returns: string[] }
      payroll_month_prior_payment_ids: {
        Args: { _payment_id: string }
        Returns: string[]
      }
      payroll_rounding_mode: { Args: { _school_id: string }; Returns: string }
      payroll_sorted_ids: { Args: { _ids: string[] }; Returns: string[] }
      populate_default_primary_indicators: {
        Args: { p_school_id: string }
        Returns: undefined
      }
      rebuild_student_concept_balances_for_active_year: {
        Args: never
        Returns: number
      }
      recalculate_payroll_payment_withholdings: {
        Args: { _payload: Json; _payment_id: string }
        Returns: undefined
      }
      register_payroll_payment_with_withholdings: {
        Args: { _payload: Json }
        Returns: string
      }
      representative_can_view_grades: {
        Args: { _momento: number; _school_year_id: string; _student_id: string }
        Returns: boolean
      }
      representative_child_in_assignment: {
        Args: { _assignment_id: string; _user_id: string }
        Returns: boolean
      }
      representative_grades_gate: {
        Args: { _momento: number; _school_year_id: string; _student_id: string }
        Returns: string
      }
      representative_has_grades_access_in_school: {
        Args: { _school_id: string }
        Returns: boolean
      }
      resolve_student_display_names: {
        Args: { _school_id: string; _student_ids: string[] }
        Returns: {
          display_name: string
          student_id: string
        }[]
      }
      resolve_user_display_names: {
        Args: { _school_id: string; _user_ids: string[] }
        Returns: {
          display_name: string
          role: string
          user_id: string
        }[]
      }
      retire_student_plan_balances: {
        Args: {
          _plan_id: string
          _school_id: string
          _school_year_id: string
          _student_id: string
        }
        Returns: undefined
      }
      school_family_counts: {
        Args: { _school_id: string }
        Returns: {
          families: number
          representatives: number
          students: number
        }[]
      }
      school_has_module: {
        Args: { _module: string; _school_id: string }
        Returns: boolean
      }
      search_normalize: { Args: { _value: string }; Returns: string }
      search_school_families: {
        Args: {
          _email?: string
          _family_id?: string
          _limit?: number
          _name?: string
          _offset?: number
          _query?: string
          _school_id: string
          _status?: string
        }
        Returns: {
          address: string
          contact_phone: string
          created_at: string
          email: string
          father_last_name: string
          id: string
          is_suspended: boolean
          mother_last_name: string
          representative_names: Json
          students: Json
          surname: string
          total_count: number
          user_id: string
        }[]
      }
      set_payroll_withholdings_status: {
        Args: {
          _date: string
          _reference: string
          _school_id: string
          _status: string
          _withholding_ids: string[]
        }
        Returns: number
      }
      undo_payroll_withholdings_status: {
        Args: { _reason: string; _school_id: string; _withholding_ids: string[] }
        Returns: number
      }
      sign: {
        Args: { algorithm?: string; payload: Json; secret: string }
        Returns: string
      }
      student_has_overdue_balance: {
        Args: {
          _school_id: string
          _school_year_id: string
          _student_id: string
        }
        Returns: boolean
      }
      student_in_assignment: {
        Args: { _assignment_id: string; _student_id: string }
        Returns: boolean
      }
      sync_unpaid_balances_for_plan_concept: {
        Args: { _plan_concept_id: string }
        Returns: undefined
      }
      teacher_can_view_student: {
        Args: { _student_id: string }
        Returns: boolean
      }
      teacher_owns_assignment: {
        Args: { _assignment_id: string; _user_id: string }
        Returns: boolean
      }
      teaches_my_children: { Args: { _teacher_id: string }; Returns: boolean }
      try_cast_double: { Args: { inp: string }; Returns: number }
      url_decode: { Args: { data: string }; Returns: string }
      url_encode: { Args: { data: string }; Returns: string }
      user_has_permission: {
        Args: { p_key: string; p_school_id: string; p_user_id: string }
        Returns: boolean
      }
      user_has_school_access_to_family: {
        Args: { _family_id: string; _user_id: string }
        Returns: boolean
      }
      user_has_school_access_to_student: {
        Args: { _student_id: string; _user_id: string }
        Returns: boolean
      }
      user_is_student: { Args: { _user_id: string }; Returns: string }
      user_school_id: { Args: { _user_id: string }; Returns: string }
      user_shares_school: {
        Args: { requesting_user_id: string; target_school_id: string }
        Returns: boolean
      }
      verify: {
        Args: { algorithm?: string; secret: string; token: string }
        Returns: {
          header: Json
          payload: Json
          valid: boolean
        }[]
      }
      void_payroll_payment: {
        Args: { _payment_id: string; _reason: string }
        Returns: undefined
      }
      with_passport_document_type: {
        Args: { _form_type: string; _options: Json }
        Returns: Json
      }
      write_payroll_payment_lines: {
        Args: {
          _contributions: Json
          _documents_by_key: Json
          _items: Json
          _payment: Database["public"]["Tables"]["payroll_payments"]["Row"]
          _withholdings: Json
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "school" | "representative" | "teacher"
      field_type:
        | "text"
        | "email"
        | "phone"
        | "number"
        | "date"
        | "select"
        | "textarea"
        | "checkbox"
        | "file"
      form_type: "representative" | "student" | "teacher"
      grade_level:
        | "pre_maternal"
        | "maternal"
        | "inicial"
        | "primaria"
        | "media_general"
        | "media_tecnica"
        | "i_nivel"
        | "ii_nivel"
        | "iii_nivel"
        | "1_grado"
        | "2_grado"
        | "3_grado"
        | "4_grado"
        | "5_grado"
        | "6_grado"
        | "1_ano"
        | "2_ano"
        | "3_ano"
        | "4_ano"
        | "5_ano"
        | "6_ano"
      institution_type: "public" | "private" | "subsidized" | "other"
      student_sex: "male" | "female"
      student_status: "active" | "suspended" | "graduated" | "completed"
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
    Enums: {
      app_role: ["admin", "school", "representative", "teacher"],
      field_type: [
        "text",
        "email",
        "phone",
        "number",
        "date",
        "select",
        "textarea",
        "checkbox",
        "file",
      ],
      form_type: ["representative", "student", "teacher"],
      grade_level: [
        "pre_maternal",
        "maternal",
        "inicial",
        "primaria",
        "media_general",
        "media_tecnica",
        "i_nivel",
        "ii_nivel",
        "iii_nivel",
        "1_grado",
        "2_grado",
        "3_grado",
        "4_grado",
        "5_grado",
        "6_grado",
        "1_ano",
        "2_ano",
        "3_ano",
        "4_ano",
        "5_ano",
        "6_ano",
      ],
      institution_type: ["public", "private", "subsidized", "other"],
      student_sex: ["male", "female"],
      student_status: ["active", "suspended", "graduated", "completed"],
    },
  },
} as const
