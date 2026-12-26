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
      connections: {
        Row: {
          created_at: string
          id: string
          person_a: string
          person_b: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          person_a: string
          person_b: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          person_a?: string
          person_b?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "connections_person_a_fkey"
            columns: ["person_a"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_person_b_fkey"
            columns: ["person_b"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_people: {
        Row: {
          goal_id: string
          person_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          goal_id: string
          person_id: string
          user_id?: string
        }
        Update: {
          goal_id?: string
          person_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_people_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_people_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_thoughts: {
        Row: {
          body: string
          color: number
          created_at: string
          id: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          color?: number
          created_at?: string
          id?: string
          position?: number
          user_id?: string
        }
        Update: {
          body?: string
          color?: number
          created_at?: string
          id?: string
          position?: number
          user_id?: string
        }
        Relationships: []
      }
      economy_entries: {
        Row: {
          amount: number
          created_at: string
          goal_id: string | null
          id: string
          kind: string
          month: string
          note: string
          source: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          goal_id?: string | null
          id?: string
          kind: string
          month: string
          note?: string
          source?: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          goal_id?: string | null
          id?: string
          kind?: string
          month?: string
          note?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "economy_entries_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      economy_profile: {
        Row: {
          age: number
          first_year: number
          past_notes: string
          setup_done: boolean
          starting_cash: number
          updated_at: string
          user_id: string
        }
        Insert: {
          age?: number
          first_year: number
          past_notes?: string
          setup_done?: boolean
          starting_cash?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          age?: number
          first_year?: number
          past_notes?: string
          setup_done?: boolean
          starting_cash?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      economy_spans: {
        Row: {
          color: number
          created_at: string
          end_month: string
          goal_id: string | null
          id: string
          layer: number
          person_id: string | null
          start_month: string
          user_id: string
        }
        Insert: {
          color?: number
          created_at?: string
          end_month: string
          goal_id?: string | null
          id?: string
          layer?: number
          person_id?: string | null
          start_month: string
          user_id?: string
        }
        Update: {
          color?: number
          created_at?: string
          end_month?: string
          goal_id?: string | null
          id?: string
          layer?: number
          person_id?: string | null
          start_month?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "economy_spans_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "economy_spans_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          created_at: string
          end_month: string | null
          icon: string
          id: string
          image_path: string | null
          notes: string
          one_liner: string
          ring: number
          start_month: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_month?: string | null
          icon?: string
          id?: string
          image_path?: string | null
          notes?: string
          one_liner?: string
          ring?: number
          start_month?: string | null
          title: string
          user_id?: string
        }
        Update: {
          created_at?: string
          end_month?: string | null
          icon?: string
          id?: string
          image_path?: string | null
          notes?: string
          one_liner?: string
          ring?: number
          start_month?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      groups: {
        Row: {
          color: number
          created_at: string
          description: string
          id: string
          name: string
          ring: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: number
          created_at?: string
          description?: string
          id?: string
          name: string
          ring?: number
          user_id?: string
        }
        Update: {
          color?: number
          created_at?: string
          description?: string
          id?: string
          name?: string
          ring?: number
          user_id?: string
        }
        Relationships: []
      }
      interactions: {
        Row: {
          created_at: string
          energy_delta: number
          friction_tags: string[]
          id: string
          kind: string
          next_action: string
          occurred_on: string
          person_id: string
          raw_notes: string
          self_betrayal_flag: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          energy_delta?: number
          friction_tags?: string[]
          id?: string
          kind?: string
          next_action?: string
          occurred_on?: string
          person_id: string
          raw_notes?: string
          self_betrayal_flag?: boolean
          user_id?: string
        }
        Update: {
          created_at?: string
          energy_delta?: number
          friction_tags?: string[]
          id?: string
          kind?: string
          next_action?: string
          occurred_on?: string
          person_id?: string
          raw_notes?: string
          self_betrayal_flag?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interactions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          city: string
          created_at: string
          fired_count: number
          group_id: string | null
          handle: string
          id: string
          lane: string
          last_interaction_on: string | null
          name: string
          notes: string
          rehire_count: number
          ring: number
          size: number
          status: string
          tags: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city?: string
          created_at?: string
          fired_count?: number
          group_id?: string | null
          handle?: string
          id?: string
          lane?: string
          last_interaction_on?: string | null
          name: string
          notes?: string
          rehire_count?: number
          ring?: number
          size?: number
          status?: string
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Update: {
          city?: string
          created_at?: string
          fired_count?: number
          group_id?: string | null
          handle?: string
          id?: string
          lane?: string
          last_interaction_on?: string | null
          name?: string
          notes?: string
          rehire_count?: number
          ring?: number
          size?: number
          status?: string
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      person_thoughts: {
        Row: {
          body: string
          created_at: string
          id: string
          person_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          person_id: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          person_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_thoughts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          author: string
          body: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          body: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          author?: string
          body?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      status_events: {
        Row: {
          created_at: string
          from_status: string | null
          id: string
          person_id: string
          to_status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_status?: string | null
          id?: string
          person_id: string
          to_status: string
          user_id: string
        }
        Update: {
          created_at?: string
          from_status?: string | null
          id?: string
          person_id?: string
          to_status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_events_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      terrain_strokes: {
        Row: {
          color: number
          created_at: string
          id: string
          points: string
          user_id: string
          width: number
        }
        ComputedFields: never
        Insert: {
          color: number
          created_at?: string
          id?: string
          points: string
          user_id?: string
          width: number
        }
        Update: {
          color?: number
          created_at?: string
          id?: string
          points?: string
          user_id?: string
          width?: number
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          hidden_goals: string[]
          hidden_notes: string[]
          note_order: string[]
          notes_doc: Json | null
          orbit_description: string
          orbit_name: string
          orbit_ring: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          hidden_goals?: string[]
          hidden_notes?: string[]
          note_order?: string[]
          notes_doc?: Json | null
          orbit_description?: string
          orbit_name?: string
          orbit_ring?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          hidden_goals?: string[]
          hidden_notes?: string[]
          note_order?: string[]
          notes_doc?: Json | null
          orbit_description?: string
          orbit_name?: string
          orbit_ring?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      world_spots: {
        Row: {
          key: string
          updated_at: string
          user_id: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          user_id?: string
          x: number
          y: number
        }
        Update: {
          key?: string
          updated_at?: string
          user_id?: string
          x?: number
          y?: number
        }
        Relationships: []
      }
    }
    Views: {
      person_friction_tags: {
        Row: {
          last_seen: string | null
          occurrences: number | null
          person_id: string | null
          tag: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "interactions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      person_stats: {
        Row: {
          energy_total: number | null
          interaction_count: number | null
          last_interaction_on: string | null
          person_id: string | null
          self_betrayal_count: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "interactions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      energy_audit: {
        Args: { p_days?: number }
        Returns: {
          energy_total: number
          handle: string
          interaction_count: number
          lane: string
          last_interaction_on: string
          name: string
          person_id: string
          self_betrayal_count: number
          status: string
          weighted_energy: number
        }[]
      }
      search_people: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          city: string
          fired_count: number
          handle: string
          id: string
          lane: string
          name: string
          rehire_count: number
          score: number
          status: string
          tags: string[]
        }[]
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
