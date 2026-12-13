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
      account_subscriptions: {
        Row: {
          billing_cycle: string
          billing_day: number | null
          billing_provider: string | null
          canceled_at: string | null
          clinic_id: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          external_customer_id: string | null
          external_subscription_id: string | null
          grace_until: string | null
          id: string
          metadata: NonNullable<Json>
          plan_code: string
          provider_environment: string | null
          reconciliation_checked_at: string | null
          scope_type: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string
          billing_day?: number | null
          billing_provider?: string | null
          canceled_at?: string | null
          clinic_id?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_customer_id?: string | null
          external_subscription_id?: string | null
          grace_until?: string | null
          id?: string
          metadata?: NonNullable<Json>
          plan_code: string
          provider_environment?: string | null
          reconciliation_checked_at?: string | null
          scope_type: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          billing_cycle?: string
          billing_day?: number | null
          billing_provider?: string | null
          canceled_at?: string | null
          clinic_id?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_customer_id?: string | null
          external_subscription_id?: string | null
          grace_until?: string | null
          id?: string
          metadata?: NonNullable<Json>
          plan_code?: string
          provider_environment?: string | null
          reconciliation_checked_at?: string | null
          scope_type?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "account_subscriptions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_subscriptions_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      admin_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string | null
          entity_id: string | null
          id: string
          metadata: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          metadata?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          metadata?: Json | null
        }
        Relationships: []
      }
      backups: {
        Row: {
          created_at: string
          created_by: string | null
          file_name: string
          file_size_bytes: number | null
          id: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_name: string
          file_size_bytes?: number | null
          id?: string
          notes?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_name?: string
          file_size_bytes?: number | null
          id?: string
          notes?: string | null
        }
        Relationships: []
      }
      billing_cancel_executions: {
        Row: {
          actor_session_id: string
          actor_user_id: string
          created_at: string
          error_code: string | null
          finished_at: string | null
          lease_token: string
          outcome: string | null
          provider_customer_id: string
          provider_environment: string
          provider_proof_hash: string | null
          provider_subscription_id: string
          provider_write_started_at: string | null
          reason: string
          reconcile_only: boolean
          request_id: string
        }
        ComputedFields: never
        Insert: {
          actor_session_id: string
          actor_user_id: string
          created_at?: string
          error_code?: string | null
          finished_at?: string | null
          lease_token: string
          outcome?: string | null
          provider_customer_id: string
          provider_environment: string
          provider_proof_hash?: string | null
          provider_subscription_id: string
          provider_write_started_at?: string | null
          reason: string
          reconcile_only: boolean
          request_id: string
        }
        Update: {
          actor_session_id?: string
          actor_user_id?: string
          created_at?: string
          error_code?: string | null
          finished_at?: string | null
          lease_token?: string
          outcome?: string | null
          provider_customer_id?: string
          provider_environment?: string
          provider_proof_hash?: string | null
          provider_subscription_id?: string
          provider_write_started_at?: string | null
          reason?: string
          reconcile_only?: boolean
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_cancel_executions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "billing_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_change_request_events: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          id: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          id?: string
          request_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_change_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "billing_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_change_requests: {
        Row: {
          clinic_id: string
          completed_at: string | null
          created_at: string
          currency: string
          current_amount_cents: number
          current_plan_code: string
          current_plan_name: string
          effective_not_before: string
          execution_actor: string | null
          execution_lease_token: string | null
          execution_lease_until: string | null
          execution_session_id: string | null
          id: string
          kind: string
          last_error_code: string | null
          paid_period_end: string | null
          provider_environment: string
          provider_write_started_at: string | null
          quote_snapshot: NonNullable<Json>
          quote_token: string
          requested_by: string
          status: string
          subscription_id: string
          target_amount_cents: number | null
          target_plan_code: string | null
          target_plan_name: string | null
          withdrawn_at: string | null
          withdrawn_by: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id: string
          completed_at?: string | null
          created_at?: string
          currency: string
          current_amount_cents: number
          current_plan_code: string
          current_plan_name: string
          effective_not_before: string
          execution_actor?: string | null
          execution_lease_token?: string | null
          execution_lease_until?: string | null
          execution_session_id?: string | null
          id?: string
          kind: string
          last_error_code?: string | null
          paid_period_end?: string | null
          provider_environment: string
          provider_write_started_at?: string | null
          quote_snapshot: NonNullable<Json>
          quote_token: string
          requested_by: string
          status?: string
          subscription_id: string
          target_amount_cents?: number | null
          target_plan_code?: string | null
          target_plan_name?: string | null
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Update: {
          clinic_id?: string
          completed_at?: string | null
          created_at?: string
          currency?: string
          current_amount_cents?: number
          current_plan_code?: string
          current_plan_name?: string
          effective_not_before?: string
          execution_actor?: string | null
          execution_lease_token?: string | null
          execution_lease_until?: string | null
          execution_session_id?: string | null
          id?: string
          kind?: string
          last_error_code?: string | null
          paid_period_end?: string | null
          provider_environment?: string
          provider_write_started_at?: string | null
          quote_snapshot?: NonNullable<Json>
          quote_token?: string
          requested_by?: string
          status?: string
          subscription_id?: string
          target_amount_cents?: number | null
          target_plan_code?: string | null
          target_plan_name?: string | null
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_change_requests_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_change_requests_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "account_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_database_scheduler: {
        Row: {
          configured_at: string
          cron_job_id: number
          enabled: boolean
          last_dispatched_at: string | null
          last_request_id: number | null
          provider_environment: string
          worker_secret_id: string
        }
        ComputedFields: never
        Insert: {
          configured_at?: string
          cron_job_id: number
          enabled?: boolean
          last_dispatched_at?: string | null
          last_request_id?: number | null
          provider_environment: string
          worker_secret_id: string
        }
        Update: {
          configured_at?: string
          cron_job_id?: number
          enabled?: boolean
          last_dispatched_at?: string | null
          last_request_id?: number | null
          provider_environment?: string
          worker_secret_id?: string
        }
        Relationships: []
      }
      billing_event_replays: {
        Row: {
          event_id: string
          id: string
          operator_ref: string
          previous_attempt_count: number
          provider_environment: string
          provider_event_id: string
          reason: string
          requested_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          id?: string
          operator_ref: string
          previous_attempt_count: number
          provider_environment: string
          provider_event_id: string
          reason: string
          requested_at?: string
        }
        Update: {
          event_id?: string
          id?: string
          operator_ref?: string
          previous_attempt_count?: number
          provider_environment?: string
          provider_event_id?: string
          reason?: string
          requested_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_event_replays_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "billing_events"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_events: {
        Row: {
          attempt_count: number
          error_message: string | null
          event_type: string
          id: string
          lease_token: string | null
          lease_until: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          processed_at: string | null
          provider: string
          provider_environment: string
          provider_event_id: string
          received_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          error_message?: string | null
          event_type: string
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider: string
          provider_environment: string
          provider_event_id: string
          received_at?: string
          status?: string
        }
        Update: {
          attempt_count?: number
          error_message?: string | null
          event_type?: string
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider?: string
          provider_environment?: string
          provider_event_id?: string
          received_at?: string
          status?: string
        }
        Relationships: []
      }
      billing_payments: {
        Row: {
          amount_cents: number
          checkout_intent_id: string | null
          clinic_id: string
          created_at: string
          currency: string
          id: string
          metadata: NonNullable<Json>
          paid_at: string | null
          period_end: string | null
          period_start: string | null
          provider: string | null
          provider_environment: string | null
          provider_payment_id: string | null
          status: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          checkout_intent_id?: string | null
          clinic_id: string
          created_at?: string
          currency?: string
          id?: string
          metadata?: NonNullable<Json>
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          provider?: string | null
          provider_environment?: string | null
          provider_payment_id?: string | null
          status: string
          subscription_id: string
        }
        Update: {
          amount_cents?: number
          checkout_intent_id?: string | null
          clinic_id?: string
          created_at?: string
          currency?: string
          id?: string
          metadata?: NonNullable<Json>
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          provider?: string | null
          provider_environment?: string | null
          provider_payment_id?: string | null
          status?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_payments_checkout_intent_id_fkey"
            columns: ["checkout_intent_id"]
            isOneToOne: false
            referencedRelation: "checkout_intents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_payments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "account_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_plan_change_executions: {
        Row: {
          actor_session_id: string
          actor_user_id: string
          created_at: string
          error_code: string | null
          finished_at: string | null
          invoice_count: number | null
          invoice_digest: string | null
          lease_token: string
          outcome: string | null
          provider_customer_id: string
          provider_environment: string
          provider_proof_hash: string | null
          provider_subscription_id: string
          provider_write_started_at: string | null
          reason: string
          reconcile_only: boolean
          request_id: string
        }
        ComputedFields: never
        Insert: {
          actor_session_id: string
          actor_user_id: string
          created_at?: string
          error_code?: string | null
          finished_at?: string | null
          invoice_count?: number | null
          invoice_digest?: string | null
          lease_token: string
          outcome?: string | null
          provider_customer_id: string
          provider_environment: string
          provider_proof_hash?: string | null
          provider_subscription_id: string
          provider_write_started_at?: string | null
          reason: string
          reconcile_only: boolean
          request_id: string
        }
        Update: {
          actor_session_id?: string
          actor_user_id?: string
          created_at?: string
          error_code?: string | null
          finished_at?: string | null
          invoice_count?: number | null
          invoice_digest?: string | null
          lease_token?: string
          outcome?: string | null
          provider_customer_id?: string
          provider_environment?: string
          provider_proof_hash?: string | null
          provider_subscription_id?: string
          provider_write_started_at?: string | null
          reason?: string
          reconcile_only?: boolean
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_plan_change_executions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "billing_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_plan_periods: {
        Row: {
          activated_at: string | null
          amount_cents: number
          clinic_id: string
          created_at: string
          effective_date: string
          id: string
          last_checked_at: string | null
          plan_code: string
          previous_amount_cents: number
          previous_plan_code: string
          provider_environment: string
          quote_snapshot: NonNullable<Json>
          request_id: string
          state: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          amount_cents: number
          clinic_id: string
          created_at?: string
          effective_date: string
          id?: string
          last_checked_at?: string | null
          plan_code: string
          previous_amount_cents: number
          previous_plan_code: string
          provider_environment: string
          quote_snapshot: NonNullable<Json>
          request_id: string
          state?: string
          subscription_id: string
        }
        Update: {
          activated_at?: string | null
          amount_cents?: number
          clinic_id?: string
          created_at?: string
          effective_date?: string
          id?: string
          last_checked_at?: string | null
          plan_code?: string
          previous_amount_cents?: number
          previous_plan_code?: string
          provider_environment?: string
          quote_snapshot?: NonNullable<Json>
          request_id?: string
          state?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_plan_periods_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_plan_periods_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "billing_plan_periods_previous_plan_code_fkey"
            columns: ["previous_plan_code"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "billing_plan_periods_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "billing_change_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_plan_periods_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "account_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_plans: {
        Row: {
          account_scope: string
          code: string
          created_at: string
          currency: string
          description: string | null
          display_order: number
          features: NonNullable<Json>
          is_active: boolean
          max_company_links: number
          max_members: number
          max_sessions: number
          monthly_price_cents: number
          name: string
          storage_bytes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_scope: string
          code: string
          created_at?: string
          currency?: string
          description?: string | null
          display_order?: number
          features?: NonNullable<Json>
          is_active?: boolean
          max_company_links?: number
          max_members?: number
          max_sessions?: number
          monthly_price_cents: number
          name: string
          storage_bytes?: number
          updated_at?: string
        }
        Update: {
          account_scope?: string
          code?: string
          created_at?: string
          currency?: string
          description?: string | null
          display_order?: number
          features?: NonNullable<Json>
          is_active?: boolean
          max_company_links?: number
          max_members?: number
          max_sessions?: number
          monthly_price_cents?: number
          name?: string
          storage_bytes?: number
          updated_at?: string
        }
        Relationships: []
      }
      billing_provider_customers: {
        Row: {
          clinic_id: string
          created_at: string
          profile_synced_at: string | null
          provider: string
          provider_customer_id: string
          provider_environment: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clinic_id: string
          created_at?: string
          profile_synced_at?: string | null
          provider: string
          provider_customer_id: string
          provider_environment: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          profile_synced_at?: string | null
          provider?: string
          provider_customer_id?: string
          provider_environment?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_provider_customers_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_provider_operations: {
        Row: {
          attempt_count: number
          created_at: string
          external_reference: string
          id: string
          idempotency_key: string
          last_error_code: string | null
          lease_expires_at: string | null
          lease_token: string | null
          operation_type: string
          provider: string
          provider_environment: string
          provider_resource_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          created_at?: string
          external_reference: string
          id?: string
          idempotency_key: string
          last_error_code?: string | null
          lease_expires_at?: string | null
          lease_token?: string | null
          operation_type: string
          provider: string
          provider_environment: string
          provider_resource_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          created_at?: string
          external_reference?: string
          id?: string
          idempotency_key?: string
          last_error_code?: string | null
          lease_expires_at?: string | null
          lease_token?: string | null
          operation_type?: string
          provider?: string
          provider_environment?: string
          provider_resource_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      billing_test_access: {
        Row: {
          created_at: string
          created_by: string
          enabled_until: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          enabled_until: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          enabled_until?: string
          user_id?: string
        }
        Relationships: []
      }
      billing_test_tokens: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          label: string | null
          max_redemptions: number
          redemption_count: number
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          label?: string | null
          max_redemptions?: number
          redemption_count?: number
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          label?: string | null
          max_redemptions?: number
          redemption_count?: number
          token_hash?: string
        }
        Relationships: []
      }
      billing_worker_health: {
        Row: {
          counters: NonNullable<Json>
          finished_at: string | null
          last_healthy_at: string | null
          provider_environment: string
          run_id: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          counters?: NonNullable<Json>
          finished_at?: string | null
          last_healthy_at?: string | null
          provider_environment: string
          run_id: string
          started_at?: string
          status: string
        }
        Update: {
          counters?: NonNullable<Json>
          finished_at?: string | null
          last_healthy_at?: string | null
          provider_environment?: string
          run_id?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      burr_usages: {
        Row: {
          burr_id: string
          case_id: string | null
          clinic_id: string | null
          created_at: string
          id: string
          material: string
          milled_at: string
          notes: string | null
          teeth_count: number
          teeth_numbers: number[]
        }
        ComputedFields: never
        Insert: {
          burr_id: string
          case_id?: string | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          material: string
          milled_at?: string
          notes?: string | null
          teeth_count?: number
          teeth_numbers?: number[]
        }
        Update: {
          burr_id?: string
          case_id?: string | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          material?: string
          milled_at?: string
          notes?: string | null
          teeth_count?: number
          teeth_numbers?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "burr_usages_burr_id_fkey"
            columns: ["burr_id"]
            isOneToOne: false
            referencedRelation: "burrs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "burr_usages_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      burrs: {
        Row: {
          clinic_id: string | null
          code: string | null
          created_at: string
          holder_id: string | null
          id: string
          installed_at: string
          material: string
          name: string
          notes: string | null
          removed_at: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          code?: string | null
          created_at?: string
          holder_id?: string | null
          id?: string
          installed_at?: string
          material: string
          name: string
          notes?: string | null
          removed_at?: string | null
        }
        Update: {
          clinic_id?: string | null
          code?: string | null
          created_at?: string
          holder_id?: string | null
          id?: string
          installed_at?: string
          material?: string
          name?: string
          notes?: string | null
          removed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "burrs_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "burrs_holder_id_fkey"
            columns: ["holder_id"]
            isOneToOne: false
            referencedRelation: "holders"
            referencedColumns: ["id"]
          },
        ]
      }
      cadistas: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          name: string
          user_id?: string | null
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cadistas_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      case_activity: {
        Row: {
          actor_id: string | null
          attachment_id: string | null
          case_id: string
          content: string | null
          created_at: string
          id: string
          kind: string
          mentions: string[]
          message: string | null
          metadata: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          attachment_id?: string | null
          case_id: string
          content?: string | null
          created_at?: string
          id?: string
          kind: string
          mentions?: string[]
          message?: string | null
          metadata?: Json | null
          user_id?: string | null
        }
        Update: {
          actor_id?: string | null
          attachment_id?: string | null
          case_id?: string
          content?: string | null
          created_at?: string
          id?: string
          kind?: string
          mentions?: string[]
          message?: string | null
          metadata?: Json | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "case_activity_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_activity_reads: {
        Row: {
          activity_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_activity_reads_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "case_activity"
            referencedColumns: ["id"]
          },
        ]
      }
      case_attachments: {
        Row: {
          case_id: string
          created_at: string
          expired_at: string | null
          expires_at: string | null
          file_name: string
          id: string
          kind: string
          mime_type: string | null
          notes: string | null
          size_bytes: number | null
          storage_path: string
          uploaded_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          expired_at?: string | null
          expires_at?: string | null
          file_name: string
          id?: string
          kind?: string
          mime_type?: string | null
          notes?: string | null
          size_bytes?: number | null
          storage_path: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          case_id?: string
          created_at?: string
          expired_at?: string | null
          expires_at?: string | null
          file_name?: string
          id?: string
          kind?: string
          mime_type?: string | null
          notes?: string | null
          size_bytes?: number | null
          storage_path?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      case_checklist_items: {
        Row: {
          checked_at: string | null
          checked_by: string | null
          checklist_id: string
          created_at: string
          id: string
          label: string
          position: number
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          checked_by?: string | null
          checklist_id: string
          created_at?: string
          id?: string
          label: string
          position?: number
        }
        Update: {
          checked_at?: string | null
          checked_by?: string | null
          checklist_id?: string
          created_at?: string
          id?: string
          label?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "case_checklist_items_checklist_id_fkey"
            columns: ["checklist_id"]
            isOneToOne: false
            referencedRelation: "case_checklists"
            referencedColumns: ["id"]
          },
        ]
      }
      case_checklists: {
        Row: {
          case_id: string
          created_at: string
          created_by: string | null
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          title: string
        }
        Update: {
          case_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_checklists_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_components: {
        Row: {
          case_id: string
          component_id: string
          created_at: string
          id: string
          notes: string | null
          qty: number
        }
        ComputedFields: never
        Insert: {
          case_id: string
          component_id: string
          created_at?: string
          id?: string
          notes?: string | null
          qty?: number
        }
        Update: {
          case_id?: string
          component_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "case_components_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_components_component_id_fkey"
            columns: ["component_id"]
            isOneToOne: false
            referencedRelation: "components"
            referencedColumns: ["id"]
          },
        ]
      }
      case_implant_teeth: {
        Row: {
          case_id: string
          clinic_id: string | null
          created_at: string
          id: string
          implant_system_id: string | null
          qty: number
          reversed_at: string | null
          stock_item_id: string | null
          tooth_fdi: number
        }
        ComputedFields: never
        Insert: {
          case_id: string
          clinic_id?: string | null
          created_at?: string
          id?: string
          implant_system_id?: string | null
          qty?: number
          reversed_at?: string | null
          stock_item_id?: string | null
          tooth_fdi: number
        }
        Update: {
          case_id?: string
          clinic_id?: string | null
          created_at?: string
          id?: string
          implant_system_id?: string | null
          qty?: number
          reversed_at?: string | null
          stock_item_id?: string | null
          tooth_fdi?: number
        }
        Relationships: [
          {
            foreignKeyName: "case_implant_teeth_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_implant_teeth_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_implant_teeth_implant_system_id_fkey"
            columns: ["implant_system_id"]
            isOneToOne: false
            referencedRelation: "implant_systems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_implant_teeth_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      case_stages: {
        Row: {
          case_id: string
          completed_at: string | null
          created_at: string
          id: string
          pending_count: number
          position: number
          stage_id: string
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          case_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          pending_count?: number
          position?: number
          stage_id: string
          started_at?: string | null
        }
        Update: {
          case_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          pending_count?: number
          position?: number
          stage_id?: string
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "case_stages_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_stages_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
        ]
      }
      case_stock_consumptions: {
        Row: {
          case_id: string
          clinic_id: string | null
          created_at: string
          created_by: string | null
          id: string
          qty: number
          reversed_at: string | null
          rule_id: string | null
          stage_id: string | null
          stock_item_id: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          clinic_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          qty?: number
          reversed_at?: string | null
          rule_id?: string | null
          stage_id?: string | null
          stock_item_id: string
        }
        Update: {
          case_id?: string
          clinic_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          qty?: number
          reversed_at?: string | null
          rule_id?: string | null
          stage_id?: string | null
          stock_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_stock_consumptions_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_stock_consumptions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_stock_consumptions_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "stock_consumption_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_stock_consumptions_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_stock_consumptions_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      case_tooth_stock_usage: {
        Row: {
          case_id: string
          clinic_id: string | null
          created_at: string
          created_by: string | null
          id: string
          qty: number
          reversed_at: string | null
          rule_id: string | null
          stock_item_id: string
          tooth_fdi: number
        }
        ComputedFields: never
        Insert: {
          case_id: string
          clinic_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          qty?: number
          reversed_at?: string | null
          rule_id?: string | null
          stock_item_id: string
          tooth_fdi: number
        }
        Update: {
          case_id?: string
          clinic_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          qty?: number
          reversed_at?: string | null
          rule_id?: string | null
          stock_item_id?: string
          tooth_fdi?: number
        }
        Relationships: [
          {
            foreignKeyName: "case_tooth_stock_usage_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_tooth_stock_usage_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_tooth_stock_usage_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "stock_consumption_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_tooth_stock_usage_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      case_types: {
        Row: {
          abbreviation: string | null
          created_at: string
          id: string
          name: string
          position: number
        }
        ComputedFields: never
        Insert: {
          abbreviation?: string | null
          created_at?: string
          id?: string
          name: string
          position?: number
        }
        Update: {
          abbreviation?: string | null
          created_at?: string
          id?: string
          name?: string
          position?: number
        }
        Relationships: []
      }
      case_types_link: {
        Row: {
          case_id: string
          case_type_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          case_type_id: string
          created_at?: string
        }
        Update: {
          case_id?: string
          case_type_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_types_link_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_types_link_case_type_id_fkey"
            columns: ["case_type_id"]
            isOneToOne: false
            referencedRelation: "case_types"
            referencedColumns: ["id"]
          },
        ]
      }
      cases: {
        Row: {
          arch: string | null
          cadista_id: string | null
          case_label: string | null
          case_number: number | null
          case_type_id: string | null
          created_at: string
          current_phase_id: string | null
          current_stage_id: string | null
          delivery_date: string
          dissilicato_stock_item_id: string | null
          doctor_id: string | null
          elements_count: number
          elements_dissilicato: number
          elements_zirconia: number
          entry_date: string
          finished_at: string | null
          folder_done: boolean
          folder_url: string | null
          gum_info: Json | null
          has_mockup: boolean
          has_provisional: boolean
          id: string
          implant_system_id: string | null
          implant_system_ids: string[]
          implant_teeth: number[]
          model_done: boolean
          notes: string | null
          patient_id: string
          prosthesis_groups: NonNullable<Json>
          reopened_at: string | null
          reopened_count: number
          requested_by: string | null
          scan_done: boolean
          scan_jig_id: string | null
          sibling_case_id: string | null
          status: string
          stock_consumed_at: string | null
          teeth_dissilicato: number[]
          teeth_numbers: number[]
          teeth_zirconia: number[]
          tooth_case_types: NonNullable<Json>
          tooth_color_id: string | null
          tooth_implant_systems: NonNullable<Json>
          tooth_ti_bases: NonNullable<Json>
          updated_at: string
          workflow_key: string | null
          workflow_version: number | null
          zirconia_stock_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          arch?: string | null
          cadista_id?: string | null
          case_label?: string | null
          case_number?: number | null
          case_type_id?: string | null
          created_at?: string
          current_phase_id?: string | null
          current_stage_id?: string | null
          delivery_date: string
          dissilicato_stock_item_id?: string | null
          doctor_id?: string | null
          elements_count?: number
          elements_dissilicato?: number
          elements_zirconia?: number
          entry_date?: string
          finished_at?: string | null
          folder_done?: boolean
          folder_url?: string | null
          gum_info?: Json | null
          has_mockup?: boolean
          has_provisional?: boolean
          id?: string
          implant_system_id?: string | null
          implant_system_ids?: string[]
          implant_teeth?: number[]
          model_done?: boolean
          notes?: string | null
          patient_id: string
          prosthesis_groups?: NonNullable<Json>
          reopened_at?: string | null
          reopened_count?: number
          requested_by?: string | null
          scan_done?: boolean
          scan_jig_id?: string | null
          sibling_case_id?: string | null
          status?: string
          stock_consumed_at?: string | null
          teeth_dissilicato?: number[]
          teeth_numbers?: number[]
          teeth_zirconia?: number[]
          tooth_case_types?: NonNullable<Json>
          tooth_color_id?: string | null
          tooth_implant_systems?: NonNullable<Json>
          tooth_ti_bases?: NonNullable<Json>
          updated_at?: string
          workflow_key?: string | null
          workflow_version?: number | null
          zirconia_stock_item_id?: string | null
        }
        Update: {
          arch?: string | null
          cadista_id?: string | null
          case_label?: string | null
          case_number?: number | null
          case_type_id?: string | null
          created_at?: string
          current_phase_id?: string | null
          current_stage_id?: string | null
          delivery_date?: string
          dissilicato_stock_item_id?: string | null
          doctor_id?: string | null
          elements_count?: number
          elements_dissilicato?: number
          elements_zirconia?: number
          entry_date?: string
          finished_at?: string | null
          folder_done?: boolean
          folder_url?: string | null
          gum_info?: Json | null
          has_mockup?: boolean
          has_provisional?: boolean
          id?: string
          implant_system_id?: string | null
          implant_system_ids?: string[]
          implant_teeth?: number[]
          model_done?: boolean
          notes?: string | null
          patient_id?: string
          prosthesis_groups?: NonNullable<Json>
          reopened_at?: string | null
          reopened_count?: number
          requested_by?: string | null
          scan_done?: boolean
          scan_jig_id?: string | null
          sibling_case_id?: string | null
          status?: string
          stock_consumed_at?: string | null
          teeth_dissilicato?: number[]
          teeth_numbers?: number[]
          teeth_zirconia?: number[]
          tooth_case_types?: NonNullable<Json>
          tooth_color_id?: string | null
          tooth_implant_systems?: NonNullable<Json>
          tooth_ti_bases?: NonNullable<Json>
          updated_at?: string
          workflow_key?: string | null
          workflow_version?: number | null
          zirconia_stock_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cases_cadista_id_fkey"
            columns: ["cadista_id"]
            isOneToOne: false
            referencedRelation: "cadistas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_case_type_id_fkey"
            columns: ["case_type_id"]
            isOneToOne: false
            referencedRelation: "case_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_current_phase_id_fkey"
            columns: ["current_phase_id"]
            isOneToOne: false
            referencedRelation: "phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_current_stage_id_fkey"
            columns: ["current_stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_dissilicato_stock_item_id_fkey"
            columns: ["dissilicato_stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_implant_system_id_fkey"
            columns: ["implant_system_id"]
            isOneToOne: false
            referencedRelation: "implant_systems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_scan_jig_id_fkey"
            columns: ["scan_jig_id"]
            isOneToOne: false
            referencedRelation: "scan_jigs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_sibling_case_id_fkey"
            columns: ["sibling_case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_tooth_color_id_fkey"
            columns: ["tooth_color_id"]
            isOneToOne: false
            referencedRelation: "tooth_colors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_zirconia_stock_item_id_fkey"
            columns: ["zirconia_stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_templates: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          items: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          items?: string[]
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          items?: string[]
          title?: string
        }
        Relationships: []
      }
      checkout_intents: {
        Row: {
          amount_cents: number
          billing_provider: string | null
          cancel_url: string | null
          clinic_id: string | null
          created_at: string
          currency: string
          expires_at: string
          id: string
          metadata: NonNullable<Json>
          plan_code: string
          provider_checkout_id: string | null
          provider_environment: string | null
          provider_payment_id: string | null
          provider_payment_url: string | null
          status: string
          subscription_id: string
          success_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          billing_provider?: string | null
          cancel_url?: string | null
          clinic_id?: string | null
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          metadata?: NonNullable<Json>
          plan_code: string
          provider_checkout_id?: string | null
          provider_environment?: string | null
          provider_payment_id?: string | null
          provider_payment_url?: string | null
          status?: string
          subscription_id: string
          success_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          billing_provider?: string | null
          cancel_url?: string | null
          clinic_id?: string | null
          created_at?: string
          currency?: string
          expires_at?: string
          id?: string
          metadata?: NonNullable<Json>
          plan_code?: string
          provider_checkout_id?: string | null
          provider_environment?: string | null
          provider_payment_id?: string | null
          provider_payment_url?: string | null
          status?: string
          subscription_id?: string
          success_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_intents_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_intents_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "checkout_intents_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "account_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_appointments: {
        Row: {
          clinic_id: string
          created_at: string
          created_by: string | null
          doctor_id: string | null
          ends_at: string
          id: string
          notes: string | null
          patient_id: string
          starts_at: string
          status: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clinic_id: string
          created_at?: string
          created_by?: string | null
          doctor_id?: string | null
          ends_at: string
          id?: string
          notes?: string | null
          patient_id: string
          starts_at: string
          status?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          doctor_id?: string | null
          ends_at?: string
          id?: string
          notes?: string | null
          patient_id?: string
          starts_at?: string
          status?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_appointments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_appointments_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_financial_entries: {
        Row: {
          amount_cents: number
          appointment_id: string | null
          category: string | null
          clinic_id: string
          created_at: string
          created_by: string | null
          description: string
          due_date: string | null
          id: string
          kind: string
          paid_at: string | null
          patient_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          appointment_id?: string | null
          category?: string | null
          clinic_id: string
          created_at?: string
          created_by?: string | null
          description: string
          due_date?: string | null
          id?: string
          kind: string
          paid_at?: string | null
          patient_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          appointment_id?: string | null
          category?: string | null
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string | null
          id?: string
          kind?: string
          paid_at?: string | null
          patient_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_financial_entries_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "clinic_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_financial_entries_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_financial_entries_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_members: {
        Row: {
          access_source: string
          clinic_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          invited_by: string | null
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_source?: string
          clinic_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          invited_by?: string | null
          role?: string
          status?: string
          user_id: string
        }
        Update: {
          access_source?: string
          clinic_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          invited_by?: string | null
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_members_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_patient_evolutions: {
        Row: {
          appointment_id: string | null
          author_id: string | null
          case_id: string | null
          clinic_id: string
          created_at: string
          description: string
          id: string
          patient_id: string
          procedure: string | null
          teeth_numbers: number[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          author_id?: string | null
          case_id?: string | null
          clinic_id: string
          created_at?: string
          description: string
          id?: string
          patient_id: string
          procedure?: string | null
          teeth_numbers?: number[]
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          author_id?: string | null
          case_id?: string | null
          clinic_id?: string
          created_at?: string
          description?: string
          id?: string
          patient_id?: string
          procedure?: string | null
          teeth_numbers?: number[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_patient_evolutions_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "clinic_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_patient_evolutions_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_patient_evolutions_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_patient_evolutions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_patient_evolutions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_role_permissions: {
        Row: {
          allowed: boolean
          clinic_id: string
          created_at: string
          id: string
          permission: string
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          clinic_id: string
          created_at?: string
          id?: string
          permission: string
          role: string
          updated_at?: string
        }
        Update: {
          allowed?: boolean
          clinic_id?: string
          created_at?: string
          id?: string
          permission?: string
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_role_permissions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_storage_entitlements: {
        Row: {
          billing_provider: string | null
          bytes: number
          clinic_id: string
          created_at: string
          created_by: string | null
          ends_at: string | null
          entitlement_key: string
          entitlement_type: string
          external_reference: string | null
          id: string
          notes: string | null
          product_code: string | null
          starts_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_provider?: string | null
          bytes: number
          clinic_id: string
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          entitlement_key: string
          entitlement_type: string
          external_reference?: string | null
          id?: string
          notes?: string | null
          product_code?: string | null
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          billing_provider?: string | null
          bytes?: number
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          entitlement_key?: string
          entitlement_type?: string
          external_reference?: string | null
          id?: string
          notes?: string | null
          product_code?: string | null
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_storage_entitlements_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_storage_entitlements_product_code_fkey"
            columns: ["product_code"]
            isOneToOne: false
            referencedRelation: "storage_products"
            referencedColumns: ["code"]
          },
        ]
      }
      clinical_creation_requests: {
        Row: {
          actor_id: string
          clinic_id: string
          created_at: string
          input_hash: string
          kind: string
          request_key: string
          result_ids: string[]
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          clinic_id: string
          created_at?: string
          input_hash: string
          kind: string
          request_key: string
          result_ids: string[]
        }
        Update: {
          actor_id?: string
          clinic_id?: string
          created_at?: string
          input_hash?: string
          kind?: string
          request_key?: string
          result_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "clinical_creation_requests_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      clinics: {
        Row: {
          billing_exempt: boolean
          company_type: string
          created_at: string
          id: string
          invite_code: string | null
          kind: string | null
          modules_enabled: string[]
          name: string
          owner_id: string | null
          storage_limit_bytes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_exempt?: boolean
          company_type?: string
          created_at?: string
          id?: string
          invite_code?: string | null
          kind?: string | null
          modules_enabled?: string[]
          name: string
          owner_id?: string | null
          storage_limit_bytes?: number
          updated_at?: string
        }
        Update: {
          billing_exempt?: boolean
          company_type?: string
          created_at?: string
          id?: string
          invite_code?: string | null
          kind?: string | null
          modules_enabled?: string[]
          name?: string
          owner_id?: string | null
          storage_limit_bytes?: number
          updated_at?: string
        }
        Relationships: []
      }
      company_billing_profiles: {
        Row: {
          address_complement: string | null
          address_line: string
          address_number: string
          billing_email: string
          billing_phone_digits: string
          city: string
          clinic_id: string
          country_code: string
          created_at: string
          district: string
          legal_name: string
          postal_code_digits: string
          state: string
          tax_id_digits: string
          tax_id_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_complement?: string | null
          address_line: string
          address_number: string
          billing_email: string
          billing_phone_digits: string
          city: string
          clinic_id: string
          country_code?: string
          created_at?: string
          district: string
          legal_name: string
          postal_code_digits: string
          state: string
          tax_id_digits: string
          tax_id_type: string
          updated_at?: string
        }
        Update: {
          address_complement?: string | null
          address_line?: string
          address_number?: string
          billing_email?: string
          billing_phone_digits?: string
          city?: string
          clinic_id?: string
          country_code?: string
          created_at?: string
          district?: string
          legal_name?: string
          postal_code_digits?: string
          state?: string
          tax_id_digits?: string
          tax_id_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_billing_profiles_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: true
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      company_sessions: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          session_type: string
          settings: NonNullable<Json>
          sharing_mode: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          session_type: string
          settings?: NonNullable<Json>
          sharing_mode?: string
          status?: string
          updated_at?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          session_type?: string
          settings?: NonNullable<Json>
          sharing_mode?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_sessions_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      component_categories: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          name: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          name: string
          position?: number
          updated_at?: string
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          name?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "component_categories_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      components: {
        Row: {
          category: string | null
          clinic_id: string | null
          created_at: string
          id: string
          manufacturer: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          manufacturer?: string | null
          name: string
        }
        Update: {
          category?: string | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          manufacturer?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "components_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      doctors: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          name: string
          user_id?: string | null
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "doctors_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      holders: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          name: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "holders_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      implant_component_types: {
        Row: {
          active: boolean
          clinic_id: string | null
          created_at: string
          id: string
          name: string
          position: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          clinic_id?: string | null
          created_at?: string
          id?: string
          name: string
          position?: number
        }
        Update: {
          active?: boolean
          clinic_id?: string | null
          created_at?: string
          id?: string
          name?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "implant_component_types_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      implant_system_components: {
        Row: {
          clinic_id: string | null
          component_type_id: string | null
          created_at: string
          id: string
          implant_system_id: string
          name: string
          notes: string | null
          sku: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          component_type_id?: string | null
          created_at?: string
          id?: string
          implant_system_id: string
          name: string
          notes?: string | null
          sku?: string | null
        }
        Update: {
          clinic_id?: string | null
          component_type_id?: string | null
          created_at?: string
          id?: string
          implant_system_id?: string
          name?: string
          notes?: string | null
          sku?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "implant_system_components_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "implant_system_components_component_type_id_fkey"
            columns: ["component_type_id"]
            isOneToOne: false
            referencedRelation: "implant_component_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "implant_system_components_implant_system_id_fkey"
            columns: ["implant_system_id"]
            isOneToOne: false
            referencedRelation: "implant_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      implant_systems: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          line: string | null
          manufacturer: string | null
          name: string
          notes: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          line?: string | null
          manufacturer?: string | null
          name: string
          notes?: string | null
          sort_order?: number
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          line?: string | null
          manufacturer?: string | null
          name?: string
          notes?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "implant_systems_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      model_annotations: {
        Row: {
          author_id: string | null
          case_id: string
          color: string | null
          content: string | null
          created_at: string
          id: string
          label: string | null
          position: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          case_id: string
          color?: string | null
          content?: string | null
          created_at?: string
          id?: string
          label?: string | null
          position?: Json | null
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          case_id?: string
          color?: string | null
          content?: string | null
          created_at?: string
          id?: string
          label?: string | null
          position?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "model_annotations_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          content: string
          created_at: string | null
          id: string
          metadata: NonNullable<Json>
          read_at: string | null
          recipient_id: string | null
          sender_id: string | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          read_at?: string | null
          recipient_id?: string | null
          sender_id?: string | null
          title: string
          type?: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          read_at?: string | null
          recipient_id?: string | null
          sender_id?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_attachments: {
        Row: {
          clinic_id: string | null
          created_at: string
          description: string | null
          file_path: string
          file_url: string
          id: string
          kind: string
          mime_type: string | null
          patient_id: string
          size_bytes: number
          thumbnail_url: string | null
          title: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          description?: string | null
          file_path: string
          file_url?: string
          id?: string
          kind?: string
          mime_type?: string | null
          patient_id: string
          size_bytes?: number
          thumbnail_url?: string | null
          title: string
          uploaded_by?: string | null
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          description?: string | null
          file_path?: string
          file_url?: string
          id?: string
          kind?: string
          mime_type?: string | null
          patient_id?: string
          size_bytes?: number
          thumbnail_url?: string | null
          title?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_attachments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_attachments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string | null
          age: number
          allergies: string | null
          birth_date: string | null
          clinic_id: string | null
          clinical_notes: string | null
          cpf: string | null
          created_at: string
          email: string | null
          first_name: string | null
          gender: string | null
          id: string
          last_name: string | null
          medical_history: string | null
          medications: string | null
          name: string
          notes: string | null
          phone: string | null
          photo_url: string | null
          rg: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          age?: number
          allergies?: string | null
          birth_date?: string | null
          clinic_id?: string | null
          clinical_notes?: string | null
          cpf?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string
          last_name?: string | null
          medical_history?: string | null
          medications?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          rg?: string | null
        }
        Update: {
          address?: string | null
          age?: number
          allergies?: string | null
          birth_date?: string | null
          clinic_id?: string | null
          clinical_notes?: string | null
          cpf?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string
          last_name?: string | null
          medical_history?: string | null
          medications?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          rg?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      phase_assignments: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          phase_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          phase_id: string
          user_id: string
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          phase_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phase_assignments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phase_assignments_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "phases"
            referencedColumns: ["id"]
          },
        ]
      }
      phases: {
        Row: {
          clinic_id: string | null
          color: string
          created_at: string
          id: string
          is_terminal: boolean
          name: string
          on_complete_action: string
          position: number
          target_phase_id: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          color?: string
          created_at?: string
          id?: string
          is_terminal?: boolean
          name: string
          on_complete_action?: string
          position?: number
          target_phase_id?: string | null
        }
        Update: {
          clinic_id?: string | null
          color?: string
          created_at?: string
          id?: string
          is_terminal?: boolean
          name?: string
          on_complete_action?: string
          position?: number
          target_phase_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phases_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phases_target_phase_id_fkey"
            columns: ["target_phase_id"]
            isOneToOne: false
            referencedRelation: "phases"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_operator_audit: {
        Row: {
          action: string
          id: string
          performed_at: string
          reason: string
          target_environment: string
          target_ref: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          id?: string
          performed_at?: string
          reason: string
          target_environment: string
          target_ref: string
          user_id: string
        }
        Update: {
          action?: string
          id?: string
          performed_at?: string
          reason?: string
          target_environment?: string
          target_ref?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_operators: {
        Row: {
          enabled: boolean
          enrolled_at: string
          enrolled_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          enrolled_at?: string
          enrolled_by: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          enrolled_at?: string
          enrolled_by?: string
          user_id?: string
        }
        Relationships: []
      }
      private_file_rotation_jobs: {
        Row: {
          authorization_note: string
          authorized_at: string
          claimed_at: string | null
          completed_at: string | null
          created_at: string
          expires_at: string
          id: string
          lease_token: string | null
          lease_until: string | null
          receipt: Json | null
          status: string
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          authorization_note: string
          authorized_at?: string
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          expires_at: string
          id: string
          lease_token?: string | null
          lease_until?: string | null
          receipt?: Json | null
          status?: string
          token_hash?: string | null
        }
        Update: {
          authorization_note?: string
          authorized_at?: string
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          receipt?: Json | null
          status?: string
          token_hash?: string | null
        }
        Relationships: []
      }
      private_file_rotation_targets: {
        Row: {
          activated_at: string | null
          bucket: string
          content_hash: string | null
          id: string
          job_id: string
          new_path: string
          old_http_status: number | null
          old_path: string
          old_reference: string
          old_signed_url: string
          size_bytes: number
          status: string
          storage_file_id: string
          subject_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          bucket: string
          content_hash?: string | null
          id?: string
          job_id: string
          new_path: string
          old_http_status?: number | null
          old_path: string
          old_reference: string
          old_signed_url: string
          size_bytes: number
          status?: string
          storage_file_id: string
          subject_id: string
          verified_at?: string | null
        }
        Update: {
          activated_at?: string | null
          bucket?: string
          content_hash?: string | null
          id?: string
          job_id?: string
          new_path?: string
          old_http_status?: number | null
          old_path?: string
          old_reference?: string
          old_signed_url?: string
          size_bytes?: number
          status?: string
          storage_file_id?: string
          subject_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "private_file_rotation_targets_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "private_file_rotation_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_accounts: {
        Row: {
          created_at: string
          profession_type: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          profession_type: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          profession_type?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_subtype: string | null
          account_type: string | null
          avatar_url: string | null
          clinic_id: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          is_default_admin: boolean
          notification_preferences: NonNullable<Json>
          phone: string | null
          profession_type: string | null
          role: string | null
          updated_at: string
          user_code: string | null
        }
        ComputedFields: never
        Insert: {
          account_subtype?: string | null
          account_type?: string | null
          avatar_url?: string | null
          clinic_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          is_default_admin?: boolean
          notification_preferences?: NonNullable<Json>
          phone?: string | null
          profession_type?: string | null
          role?: string | null
          updated_at?: string
          user_code?: string | null
        }
        Update: {
          account_subtype?: string | null
          account_type?: string | null
          avatar_url?: string | null
          clinic_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_default_admin?: boolean
          notification_preferences?: NonNullable<Json>
          phone?: string | null
          profession_type?: string | null
          role?: string | null
          updated_at?: string
          user_code?: string | null
        }
        Relationships: []
      }
      proteticos: {
        Row: {
          clinic_id: string | null
          created_at: string | null
          id: string
          name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string | null
          id?: string
          name: string
          user_id?: string | null
        }
        Update: {
          clinic_id?: string | null
          created_at?: string | null
          id?: string
          name?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "proteticos_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      radiology_instances: {
        Row: {
          byte_size: number
          checksum_sha256: string | null
          created_at: string
          id: string
          instance_number: number | null
          metadata: NonNullable<Json>
          series_id: string
          sop_class_uid: string | null
          sop_instance_uid: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          byte_size?: number
          checksum_sha256?: string | null
          created_at?: string
          id?: string
          instance_number?: number | null
          metadata?: NonNullable<Json>
          series_id: string
          sop_class_uid?: string | null
          sop_instance_uid: string
          storage_path: string
        }
        Update: {
          byte_size?: number
          checksum_sha256?: string | null
          created_at?: string
          id?: string
          instance_number?: number | null
          metadata?: NonNullable<Json>
          series_id?: string
          sop_class_uid?: string | null
          sop_instance_uid?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "radiology_instances_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "radiology_series"
            referencedColumns: ["id"]
          },
        ]
      }
      radiology_series: {
        Row: {
          created_at: string
          description: string | null
          id: string
          instance_count: number
          metadata: NonNullable<Json>
          modality: string | null
          series_instance_uid: string
          series_number: number | null
          study_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          instance_count?: number
          metadata?: NonNullable<Json>
          modality?: string | null
          series_instance_uid: string
          series_number?: number | null
          study_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          instance_count?: number
          metadata?: NonNullable<Json>
          modality?: string | null
          series_instance_uid?: string
          series_number?: number | null
          study_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "radiology_series_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "radiology_studies"
            referencedColumns: ["id"]
          },
        ]
      }
      radiology_studies: {
        Row: {
          accession_number: string | null
          clinic_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          modality: string | null
          patient_external_id: string | null
          patient_id: string | null
          requested_by: string | null
          status: string
          study_date: string | null
          study_description: string | null
          study_instance_uid: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accession_number?: string | null
          clinic_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          modality?: string | null
          patient_external_id?: string | null
          patient_id?: string | null
          requested_by?: string | null
          status?: string
          study_date?: string | null
          study_description?: string | null
          study_instance_uid: string
          updated_at?: string
        }
        Update: {
          accession_number?: string | null
          clinic_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          modality?: string | null
          patient_external_id?: string | null
          patient_id?: string | null
          requested_by?: string | null
          status?: string
          study_date?: string | null
          study_description?: string | null
          study_instance_uid?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "radiology_studies_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "radiology_studies_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      resin_pots: {
        Row: {
          active: boolean
          brand: string | null
          clinic_id: string | null
          color: string | null
          created_at: string
          created_by: string | null
          current_net_g: number
          declared_net_g: number
          expires_on: string | null
          id: string
          min_net_g: number
          name: string
          notes: string | null
          stock_item_id: string | null
          tare_g: number
          type: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand?: string | null
          clinic_id?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          current_net_g?: number
          declared_net_g?: number
          expires_on?: string | null
          id?: string
          min_net_g?: number
          name: string
          notes?: string | null
          stock_item_id?: string | null
          tare_g?: number
          type?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          brand?: string | null
          clinic_id?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          current_net_g?: number
          declared_net_g?: number
          expires_on?: string | null
          id?: string
          min_net_g?: number
          name?: string
          notes?: string | null
          stock_item_id?: string | null
          tare_g?: number
          type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resin_pots_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resin_pots_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      resin_weighings: {
        Row: {
          clinic_id: string | null
          created_at: string
          created_by: string | null
          gross_g: number
          id: string
          net_g: number
          notes: string | null
          pot_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          created_by?: string | null
          gross_g: number
          id?: string
          net_g: number
          notes?: string | null
          pot_id: string
          source?: string
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          created_by?: string | null
          gross_g?: number
          id?: string
          net_g?: number
          notes?: string | null
          pot_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "resin_weighings_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resin_weighings_pot_id_fkey"
            columns: ["pot_id"]
            isOneToOne: false
            referencedRelation: "resin_pots"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_fixture_acceptance_jobs: {
        Row: {
          claimed_at: string | null
          completed_at: string | null
          created_at: string
          expires_at: string
          id: string
          kind: string
          receipt: Json | null
          status: string
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          expires_at: string
          id: string
          kind: string
          receipt?: Json | null
          status?: string
          token_hash?: string | null
        }
        Update: {
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          kind?: string
          receipt?: Json | null
          status?: string
          token_hash?: string | null
        }
        Relationships: []
      }
      saas_fixture_reconciliation_resources: {
        Row: {
          created_at: string
          job_id: string
          payment_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          job_id: string
          payment_id: string
          subscription_id: string
        }
        Update: {
          created_at?: string
          job_id?: string
          payment_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_fixture_reconciliation_resources_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "saas_fixture_acceptance_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_fixture_reconciliation_resources_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "account_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_legacy_workflow_settings_archive: {
        Row: {
          archived_at: string
          id: string
          original_row: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          id?: string
          original_row: NonNullable<Json>
        }
        Update: {
          archived_at?: string
          id?: string
          original_row?: NonNullable<Json>
        }
        Relationships: []
      }
      scan_jigs: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          implant_system_id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          implant_system_id: string
          name: string
          sort_order?: number
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          implant_system_id?: string
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "scan_jigs_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_jigs_implant_system_id_fkey"
            columns: ["implant_system_id"]
            isOneToOne: false
            referencedRelation: "implant_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_assignments: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          stage_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          stage_id: string
          user_id: string
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          stage_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_assignments_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stage_assignments_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_return_reasons: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          label: string
          position: number
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          label: string
          position?: number
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          label?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "stage_return_reasons_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      stages: {
        Row: {
          clinic_id: string | null
          color: string
          condition_key: string | null
          created_at: string
          flow_key: string | null
          id: string
          name: string
          notify_cadista: boolean
          notify_role: string | null
          on_complete_action: string
          phase_id: string | null
          position: number
          requirements: NonNullable<Json>
          requires_implant_components: boolean
          stage_key: string | null
          target_phase_id: string | null
          target_stage_id: string | null
          workflow_version: number | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          color?: string
          condition_key?: string | null
          created_at?: string
          flow_key?: string | null
          id?: string
          name: string
          notify_cadista?: boolean
          notify_role?: string | null
          on_complete_action?: string
          phase_id?: string | null
          position?: number
          requirements?: NonNullable<Json>
          requires_implant_components?: boolean
          stage_key?: string | null
          target_phase_id?: string | null
          target_stage_id?: string | null
          workflow_version?: number | null
        }
        Update: {
          clinic_id?: string | null
          color?: string
          condition_key?: string | null
          created_at?: string
          flow_key?: string | null
          id?: string
          name?: string
          notify_cadista?: boolean
          notify_role?: string | null
          on_complete_action?: string
          phase_id?: string | null
          position?: number
          requirements?: NonNullable<Json>
          requires_implant_components?: boolean
          stage_key?: string | null
          target_phase_id?: string | null
          target_stage_id?: string | null
          workflow_version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stages_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stages_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stages_target_phase_id_fkey"
            columns: ["target_phase_id"]
            isOneToOne: false
            referencedRelation: "phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stages_target_stage_id_fkey"
            columns: ["target_stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_consumption_rules: {
        Row: {
          active: boolean
          applies_to: string
          case_type_id: string | null
          clinic_id: string | null
          created_at: string
          id: string
          mode: string
          notes: string | null
          qty_per_case: number
          qty_per_implant: number
          qty_per_tooth: number
          required: boolean
          stage_id: string | null
          stock_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          applies_to?: string
          case_type_id?: string | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          mode?: string
          notes?: string | null
          qty_per_case?: number
          qty_per_implant?: number
          qty_per_tooth?: number
          required?: boolean
          stage_id?: string | null
          stock_item_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          applies_to?: string
          case_type_id?: string | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          mode?: string
          notes?: string | null
          qty_per_case?: number
          qty_per_implant?: number
          qty_per_tooth?: number
          required?: boolean
          stage_id?: string | null
          stock_item_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_consumption_rules_case_type_id_fkey"
            columns: ["case_type_id"]
            isOneToOne: false
            referencedRelation: "case_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_consumption_rules_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_consumption_rules_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_consumption_rules_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_item_custom_fields: {
        Row: {
          clinic_id: string | null
          created_at: string
          id: string
          key: string
          stock_item_id: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          key: string
          stock_item_id: string
          value?: string | null
        }
        Update: {
          clinic_id?: string | null
          created_at?: string
          id?: string
          key?: string
          stock_item_id?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_item_custom_fields_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_item_custom_fields_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_items: {
        Row: {
          block_type: string | null
          brand: string | null
          category: Database["public"]["Enums"]["stock_category"]
          category_id: string | null
          clinic_id: string | null
          color: string | null
          component_id: string | null
          created_at: string
          id: string
          implant_system_component_id: string | null
          last_restocked_at: string | null
          min_qty: number
          name: string
          notes: string | null
          qty_on_hand: number
          requires_sintering: boolean
          type: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          block_type?: string | null
          brand?: string | null
          category: Database["public"]["Enums"]["stock_category"]
          category_id?: string | null
          clinic_id?: string | null
          color?: string | null
          component_id?: string | null
          created_at?: string
          id?: string
          implant_system_component_id?: string | null
          last_restocked_at?: string | null
          min_qty?: number
          name: string
          notes?: string | null
          qty_on_hand?: number
          requires_sintering?: boolean
          type?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          block_type?: string | null
          brand?: string | null
          category?: Database["public"]["Enums"]["stock_category"]
          category_id?: string | null
          clinic_id?: string | null
          color?: string | null
          component_id?: string | null
          created_at?: string
          id?: string
          implant_system_component_id?: string | null
          last_restocked_at?: string | null
          min_qty?: number
          name?: string
          notes?: string | null
          qty_on_hand?: number
          requires_sintering?: boolean
          type?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "component_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_component_id_fkey"
            columns: ["component_id"]
            isOneToOne: false
            referencedRelation: "components"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_implant_system_component_id_fkey"
            columns: ["implant_system_component_id"]
            isOneToOne: false
            referencedRelation: "implant_system_components"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          case_id: string | null
          clinic_id: string | null
          created_at: string
          id: string
          notes: string | null
          qty: number
          qty_after: number
          qty_before: number
          stock_item_id: string
          type: Database["public"]["Enums"]["stock_movement_type"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          case_id?: string | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          qty: number
          qty_after: number
          qty_before: number
          stock_item_id: string
          type: Database["public"]["Enums"]["stock_movement_type"]
          user_id?: string | null
        }
        Update: {
          case_id?: string | null
          clinic_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          qty?: number
          qty_after?: number
          qty_before?: number
          stock_item_id?: string
          type?: Database["public"]["Enums"]["stock_movement_type"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_files: {
        Row: {
          bucket: string
          case_id: string | null
          clinic_id: string
          created_at: string
          id: string
          mime_type: string | null
          object_path: string
          original_name: string
          patient_id: string | null
          size_bytes: number
          source_id: string | null
          source_type: string
          status: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          bucket: string
          case_id?: string | null
          clinic_id: string
          created_at?: string
          id?: string
          mime_type?: string | null
          object_path: string
          original_name: string
          patient_id?: string | null
          size_bytes?: number
          source_id?: string | null
          source_type?: string
          status?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          bucket?: string
          case_id?: string | null
          clinic_id?: string
          created_at?: string
          id?: string
          mime_type?: string | null
          object_path?: string
          original_name?: string
          patient_id?: string | null
          size_bytes?: number
          source_id?: string | null
          source_type?: string
          status?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "storage_files_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_files_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_files_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_products: {
        Row: {
          active: boolean
          bytes: number
          code: string
          created_at: string
          name: string
          product_type: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bytes: number
          code: string
          created_at?: string
          name: string
          product_type: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          bytes?: number
          code?: string
          created_at?: string
          name?: string
          product_type?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      tooth_colors: {
        Row: {
          code: string
          created_at: string
          id: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          sort_order?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_stock_access: {
        Row: {
          category_id: string
          clinic_id: string | null
          created_at: string
          created_by: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          clinic_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          user_id: string
        }
        Update: {
          category_id?: string
          clinic_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_stock_access_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "component_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_stock_access_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_settings: {
        Row: {
          auto_advance_enabled: boolean
          clinic_id: string
          id: boolean
          phases_enabled: boolean
          progress_bar_enabled: boolean
          stages_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_advance_enabled?: boolean
          clinic_id?: string
          id?: boolean
          phases_enabled?: boolean
          progress_bar_enabled?: boolean
          stages_enabled?: boolean
          updated_at?: string
        }
        Update: {
          auto_advance_enabled?: boolean
          clinic_id?: string
          id?: boolean
          phases_enabled?: boolean
          progress_bar_enabled?: boolean
          stages_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_settings_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_templates: {
        Row: {
          active_version: number
          clinic_id: string | null
          company_config_id: string
          flow_key: string
          name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active_version?: number
          clinic_id?: string | null
          company_config_id?: string
          flow_key: string
          name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active_version?: number
          clinic_id?: string | null
          company_config_id?: string
          flow_key?: string
          name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workflow_templates_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_private_file_rotation: {
        Args: {
          _bytes: number
          _hash: string
          _job: string
          _lease: string
          _target: string
        }
        Returns: boolean
      }
      active_company_member: {
        Args: { _clinic_id: string; _user_id?: string }
        Returns: boolean
      }
      add_implant_component: {
        Args: {
          _min_qty?: number
          _name: string
          _qty?: number
          _sku?: string
          _system_id: string
          _type_id: string
          _unit?: string
        }
        Returns: Json
      }
      advance_case_workflow: {
        Args: { _case_id: string; _stage_id?: string }
        Returns: Json
      }
      backend_schema_hash: { Args: Record<PropertyKey, never>; Returns: string }
      billing_apply_asaas_initial_payment: {
        Args: {
          p_amount_cents: number
          p_customer_id: string
          p_due_date: string
          p_event_id: string
          p_lease_token: string
          p_payment_id: string
          p_payment_status: string
          p_subscription_id: string
        }
        Returns: Json
      }
      billing_apply_asaas_payment_lifecycle: {
        Args: {
          p_amount_cents: number
          p_customer_id: string
          p_due_date: string
          p_event_id: string
          p_lease_token: string
          p_payment_id: string
          p_payment_status: string
          p_subscription_id: string
        }
        Returns: Json
      }
      billing_apply_asaas_subscription_lifecycle: {
        Args: {
          p_amount_cents: number
          p_customer_id: string
          p_cycle: string
          p_event_id: string
          p_external_reference: string
          p_lease_token: string
          p_provider_status: string
          p_subscription_id: string
        }
        Returns: Json
      }
      billing_apply_checkout_paid: {
        Args: {
          p_checkout_intent_id: string
          p_period_end?: string
          p_period_start?: string
          p_provider: string
          p_provider_customer_id?: string
          p_provider_payment_id: string
          p_provider_subscription_id?: string
        }
        Returns: Json
      }
      billing_apply_subscription_state: {
        Args: {
          p_external_customer_id?: string
          p_external_subscription_id?: string
          p_grace_until?: string
          p_period_end?: string
          p_period_start?: string
          p_provider?: string
          p_status: string
          p_subscription_id: string
        }
        Returns: Json
      }
      billing_bind_asaas_customer: {
        Args: {
          p_clinic_id: string
          p_provider_customer_id: string
          p_provider_environment: string
        }
        Returns: undefined
      }
      billing_bind_asaas_subscription: {
        Args: {
          p_provider_customer_id: string
          p_provider_environment: string
          p_provider_subscription_id: string
          p_subscription_id: string
        }
        Returns: undefined
      }
      billing_cancel_master_identity: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      billing_change_request_quote: {
        Args: {
          p_kind: string
          p_subscription_id: string
          p_target_plan_code: string
        }
        Returns: Json
      }
      billing_change_request_quote_base: {
        Args: {
          p_kind: string
          p_subscription_id: string
          p_target_plan_code: string
        }
        Returns: Json
      }
      billing_change_request_summary: {
        Args: { p_request_id: string }
        Returns: Json
      }
      billing_claim_asaas_events: {
        Args: { p_environment: string; p_limit?: number }
        Returns: {
          attempt_count: number
          event_type: string
          id: string
          lease_token: string
          payload: Json
        }[]
      }
      billing_claim_asaas_reconciliation_candidates: {
        Args: { p_environment: string; p_limit?: number }
        Returns: {
          customer_id: string
          provider_subscription_id: string
          subscription_id: string
        }[]
      }
      billing_claim_provider_operation: {
        Args: {
          p_external_reference: string
          p_idempotency_key: string
          p_lease_seconds?: number
          p_operation_type: string
          p_provider: string
          p_provider_environment: string
        }
        Returns: Json
      }
      billing_company_change_context: {
        Args: { p_clinic_id: string }
        Returns: Json
      }
      billing_company_history: { Args: { p_clinic_id: string }; Returns: Json }
      billing_configure_database_scheduler: {
        Args: { p_environment: string; p_worker_token: string }
        Returns: Json
      }
      billing_current_user_can_manage_company: {
        Args: { p_clinic_id: string }
        Returns: boolean
      }
      billing_database_scheduler_boundary: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      billing_database_scheduler_status: {
        Args: { p_environment: string }
        Returns: Json
      }
      billing_disable_database_scheduler: {
        Args: { p_environment: string }
        Returns: boolean
      }
      billing_enqueue_database_worker: {
        Args: { p_environment: string }
        Returns: number
      }
      billing_finish_asaas_event: {
        Args: {
          p_error_code?: string
          p_id: string
          p_lease_token: string
          p_outcome: string
        }
        Returns: boolean
      }
      billing_finish_cancel_request: {
        Args: {
          p_error_code: string
          p_lease_token: string
          p_request_id: string
          p_verified_subscription: Json
        }
        Returns: string
      }
      billing_finish_plan_change: {
        Args: {
          p_error_code: string
          p_lease_token: string
          p_request_id: string
          p_verified_subscription: Json
        }
        Returns: string
      }
      billing_finish_provider_operation: {
        Args: {
          p_error_code?: string
          p_lease_token: string
          p_operation_id: string
          p_provider_resource_id?: string
          p_status: string
        }
        Returns: boolean
      }
      billing_get_asaas_payment_document_context: {
        Args: {
          p_actor_user_id: string
          p_environment: string
          p_payment_id: string
        }
        Returns: Json
      }
      billing_get_asaas_provisioning_context: {
        Args: {
          p_actor_user_id: string
          p_provider_environment: string
          p_subscription_id: string
        }
        Returns: Json
      }
      billing_get_checkout_provisioning_context: {
        Args: {
          p_actor_user_id: string
          p_checkout_intent_id: string
          p_provider_environment: string
        }
        Returns: Json
      }
      billing_get_company_profile: {
        Args: { p_clinic_id: string }
        Returns: Json
      }
      billing_list_asaas_expired_grace: {
        Args: { p_environment: string; p_limit?: number }
        Returns: {
          payment_id: string
          subscription_id: string
        }[]
      }
      billing_mark_asaas_checkout_ready: {
        Args: {
          p_actor_user_id: string
          p_checkout_intent_id: string
          p_provider_customer_id: string
          p_provider_environment: string
          p_provider_payment_id: string
          p_provider_payment_url: string
          p_provider_subscription_id: string
        }
        Returns: Json
      }
      billing_plan_request_frozen: {
        Args: { p_request_id: string }
        Returns: boolean
      }
      billing_plan_request_ready: {
        Args: { p_request_id: string }
        Returns: boolean
      }
      billing_receive_asaas_event: {
        Args: {
          p_environment: string
          p_event_id: string
          p_event_type: string
          p_payload: Json
        }
        Returns: boolean
      }
      billing_record_worker_health: {
        Args: {
          p_counters?: Json
          p_environment: string
          p_run_id: string
          p_status: string
        }
        Returns: boolean
      }
      billing_refresh_due_plan_periods: {
        Args: { p_environment: string }
        Returns: Json
      }
      billing_refresh_subscription_plan: {
        Args: { p_subscription_id: string }
        Returns: string
      }
      billing_replay_asaas_event: {
        Args: {
          p_environment: string
          p_event_id: string
          p_operator_ref: string
          p_reason: string
        }
        Returns: boolean
      }
      billing_submit_change_request: {
        Args: {
          p_clinic_id: string
          p_kind: string
          p_quote_token: string
          p_subscription_id: string
          p_target_plan_code: string
        }
        Returns: Json
      }
      billing_subscription_base_amount: {
        Args: { p_subscription_id: string }
        Returns: number
      }
      billing_subscription_contract_amount: {
        Args: { p_subscription_id: string }
        Returns: number
      }
      billing_subscription_period_amount: {
        Args: { p_due_date: string; p_subscription_id: string }
        Returns: number
      }
      billing_subscription_price_context: {
        Args: { p_subscription_id: string }
        Returns: Json
      }
      billing_subscription_provider_amount: {
        Args: { p_subscription_id: string }
        Returns: number
      }
      billing_suspend_asaas_expired_grace: {
        Args: {
          p_customer_id: string
          p_environment: string
          p_payment_id: string
          p_provider_status: string
          p_provider_subscription_id: string
          p_subscription_id: string
        }
        Returns: boolean
      }
      billing_test_capability: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      billing_test_mark_checkout_paid: {
        Args: { p_checkout_intent_id: string }
        Returns: Json
      }
      billing_test_redeem_token: { Args: { p_token: string }; Returns: Json }
      billing_test_simulate_nonpayment: {
        Args: { p_clinic_id: string }
        Returns: Json
      }
      billing_upsert_company_profile: {
        Args: {
          p_address_complement: string
          p_address_line: string
          p_address_number: string
          p_billing_email: string
          p_billing_phone: string
          p_city: string
          p_clinic_id: string
          p_district: string
          p_legal_name: string
          p_postal_code: string
          p_state: string
          p_tax_id: string
        }
        Returns: Json
      }
      billing_user_can_manage_company: {
        Args: { p_clinic_id: string; p_user_id: string }
        Returns: boolean
      }
      billing_valid_br_tax_id: { Args: { p_value: string }; Returns: boolean }
      billing_withdraw_change_request: {
        Args: { p_clinic_id: string; p_request_id: string }
        Returns: Json
      }
      can_access_case: { Args: { _case_id: string }; Returns: boolean }
      can_access_case_row: {
        Args: {
          _cadista_id: string
          _doctor_id: string
          _patient_id: string
          _requested_by: string
          _status: string
        }
        Returns: boolean
      }
      can_access_patient: { Args: { _patient_id: string }; Returns: boolean }
      can_access_user_avatar: { Args: { _owner_id: string }; Returns: boolean }
      can_manage_clinic_permissions: {
        Args: { _clinic_id: string }
        Returns: boolean
      }
      can_manage_clinic_storage: {
        Args: { _clinic_id: string }
        Returns: boolean
      }
      can_modify_case: { Args: { _case_id: string }; Returns: boolean }
      cancel_storage_upload: { Args: { _file_id: string }; Returns: undefined }
      case_activity_visible_to_user: {
        Args: { _case_id: string; _created_at: string; _user_id?: string }
        Returns: boolean
      }
      case_cadista_assignment_started_at: {
        Args: { _case_id: string; _user_id?: string }
        Returns: string
      }
      case_flow_key: {
        Args: { _has_mockup: boolean; _has_provisional: boolean }
        Returns: string
      }
      case_notification_recipients_v040: {
        Args: { _actor?: string; _case_id: string }
        Returns: {
          user_id: string
        }[]
      }
      case_requires_sintering: { Args: { _case_id: string }; Returns: boolean }
      claim_private_file_rotation: {
        Args: { _job: string; _token_hash: string }
        Returns: Json
      }
      clinic_module_enabled: {
        Args: { _clinic_id: string; _module: string }
        Returns: boolean
      }
      clinical_permission_allowed: {
        Args: { _clinic_id: string; _permission: string }
        Returns: boolean
      }
      company_has_operational_access: {
        Args: { _clinic_id: string }
        Returns: boolean
      }
      company_subscription_snapshot: {
        Args: { _clinic_id: string }
        Returns: Json
      }
      company_team_invite_info: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      complete_storage_upload: {
        Args: { _file_id: string; _source_id?: string }
        Returns: undefined
      }
      configure_company_sessions: {
        Args: { p_clinic_id: string; p_session_types: string[] }
        Returns: Json
      }
      consume_case_stock: {
        Args: { _case_id: string; _user?: string }
        Returns: undefined
      }
      create_case_idempotent_v1: {
        Args: { _input: Json; _key: string }
        Returns: Json
      }
      create_checkout_intent:
        | { Args: { p_clinic_id: string; p_plan_code: string }; Returns: Json }
        | {
            Args: {
              p_clinic_id: string
              p_plan_code: string
              p_session_types?: string[]
            }
            Returns: Json
          }
      create_company_account: {
        Args: {
          p_full_name: string
          p_kind: string
          p_name: string
          p_plan_code?: string
          p_session_types?: string[]
        }
        Returns: Json
      }
      create_implant_system_with_stock: {
        Args: { _components?: Json; _line?: string; _name: string }
        Returns: Json
      }
      create_patient_idempotent_v1: {
        Args: { _id: string; _key: string; _values: Json }
        Returns: Json
      }
      create_professional_account: {
        Args: {
          p_full_name: string
          p_invite_code: string
          p_profession_type: string
        }
        Returns: Json
      }
      current_clinic_role: { Args: { _clinic_id: string }; Returns: string }
      current_user_can_manage_workflow: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      current_user_is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      delete_case_attachment_managed: {
        Args: { _attachment_id: string }
        Returns: Json
      }
      delete_managed_storage_file: { Args: { _file_id: string }; Returns: Json }
      export_backup: { Args: Record<PropertyKey, never>; Returns: string }
      finalize_pending_onboarding: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      finish_private_file_rotation: {
        Args: { _job: string; _lease: string }
        Returns: Json
      }
      generate_user_code: { Args: Record<PropertyKey, never>; Returns: string }
      get_storage_usage: {
        Args: Record<PropertyKey, never>
        Returns: {
          almost_full: boolean
          available_bytes: number
          clinic_id: string
          clinic_name: string
          file_count: number
          full: boolean
          limit_bytes: number
          usage_ratio: number
          used_bytes: number
        }[]
      }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ipo_internal_invariant_report: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      is_cadista: { Args: { _user_id: string }; Returns: boolean }
      is_clinic_member: {
        Args: { _clinic_id: string; _user_id: string }
        Returns: boolean
      }
      is_internal_full_access_company: {
        Args: { _clinic_id: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      link_professional_company: {
        Args: { p_invite_code: string }
        Returns: Json
      }
      my_professional_company_links: {
        Args: Record<PropertyKey, never>
        Returns: {
          access_source: string
          clinic_id: string
          clinic_name: string
          company_access_mode: string
          company_plan_code: string
          company_plan_name: string
          is_current: boolean
          membership_role: string
          membership_status: string
          sessions: string[]
        }[]
      }
      my_subscription_context: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      notify_case_stakeholders_v040: {
        Args: {
          _activity_id?: string
          _case_id: string
          _content: string
          _event_key?: string
          _extra_recipient_ids?: string[]
          _title: string
          _type?: string
        }
        Returns: number
      }
      patient_id_from_storage_path: { Args: { _name: string }; Returns: string }
      platform_master_begin_cancel_write: {
        Args: { p_lease_token: string; p_request_id: string }
        Returns: boolean
      }
      platform_master_begin_plan_change_write: {
        Args: { p_lease_token: string; p_request_id: string }
        Returns: boolean
      }
      platform_master_billing_change_requests: {
        Args: { p_search?: string }
        Returns: Json
      }
      platform_master_claim_cancel_request: {
        Args: {
          p_environment: string
          p_reason: string
          p_reconcile_only: boolean
          p_request_id: string
        }
        Returns: Json
      }
      platform_master_claim_plan_change: {
        Args: {
          p_environment: string
          p_reason: string
          p_reconcile_only: boolean
          p_request_id: string
        }
        Returns: Json
      }
      platform_master_close_external_sandbox_test: {
        Args: {
          p_confirm_manual_external?: boolean
          p_environment: string
          p_event_id: string
          p_reason: string
        }
        Returns: boolean
      }
      platform_master_dashboard: { Args: { p_search?: string }; Returns: Json }
      platform_master_operational_health: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      platform_master_replay_asaas_event: {
        Args: { p_environment: string; p_event_id: string; p_reason: string }
        Returns: boolean
      }
      prepare_fixture_private_file_rotation: {
        Args: {
          _fixture_job: string
          _signed_url: string
          _subject: string
          _token_hash: string
        }
        Returns: string
      }
      private_file_path_is_retired: {
        Args: { _bucket: string; _path: string }
        Returns: boolean
      }
      recalculate_clinic_storage_limit: {
        Args: { _clinic_id: string }
        Returns: number
      }
      register_case_implant_tooth: {
        Args: { _case_id: string; _stock_item_id: string; _tooth_fdi: number }
        Returns: Json
      }
      register_tooth_stock_usage: {
        Args: {
          _case_id: string
          _rule_id: string
          _stock_item_id: string
          _tooth_fdi: number
        }
        Returns: Json
      }
      release_storage_upload_reservation: {
        Args: { _clinic_id: string; _file_id: string }
        Returns: Json
      }
      remove_case_implant_tooth: { Args: { _id: string }; Returns: Json }
      remove_tooth_stock_usage: { Args: { _usage_id: string }; Returns: Json }
      reserve_storage_upload: {
        Args: {
          _bucket: string
          _case_id?: string
          _mime_type?: string
          _object_path: string
          _original_name?: string
          _patient_id?: string
          _size_bytes: number
          _source_type: string
        }
        Returns: {
          file_id: string
          limit_bytes: number
          used_bytes: number
        }[]
      }
      reset_default_workflows: {
        Args: { _apply_open?: boolean }
        Returns: Json
      }
      resolve_case_clinic_id: { Args: { _case_id: string }; Returns: string }
      resolve_patient_clinic_id: {
        Args: { _patient_id: string }
        Returns: string
      }
      resolve_rotated_private_file: {
        Args: { _bucket: string; _path: string }
        Returns: Json
      }
      return_case_workflow: {
        Args: {
          _case_id: string
          _notes?: string
          _reason_id?: string
          _to_stage_id?: string
        }
        Returns: Json
      }
      reverse_all_case_stock: { Args: { _case_id: string }; Returns: Json }
      reverse_case_stock: {
        Args: { _case_id: string; _user?: string }
        Returns: undefined
      }
      saas_assert_company_reference: {
        Args: { _clinic: string; _id: string; _table: string }
        Returns: undefined
      }
      saas_assert_fixture_reconciliation_job: {
        Args: { p_job_id: string }
        Returns: undefined
      }
      saas_can_read_person: {
        Args: {
          _clinic?: string
          _directory?: string
          _kind?: string
          _user: string
        }
        Returns: boolean
      }
      saas_can_read_workflow_company: {
        Args: { _clinic: string }
        Returns: boolean
      }
      saas_case_company_id: { Args: { _case: string }; Returns: string }
      saas_claim_fixture_acceptance_job: {
        Args: { p_job_id: string; p_token_hash: string }
        Returns: Json
      }
      saas_claim_fixture_asaas_events: {
        Args: { p_job_id: string }
        Returns: {
          attempt_count: number
          event_type: string
          id: string
          lease_token: string
          payload: Json
        }[]
      }
      saas_company_can_manage_people: {
        Args: { _clinic: string }
        Returns: boolean
      }
      saas_company_can_manage_stock: {
        Args: { _clinic: string }
        Returns: boolean
      }
      saas_company_can_manage_workflow: {
        Args: { _clinic: string }
        Returns: boolean
      }
      saas_company_can_read: { Args: { _clinic: string }; Returns: boolean }
      saas_company_current_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      saas_company_trusted_backend: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      saas_enqueue_fixture_asaas_recovery: {
        Args: {
          p_job_id: string
          p_payment_id: string
          p_provider_status: string
        }
        Returns: boolean
      }
      saas_finish_fixture_acceptance_job: {
        Args: { p_job_id: string; p_receipt: Json }
        Returns: boolean
      }
      saas_fixture_business_fingerprint: {
        Args: { p_job_id: string }
        Returns: string
      }
      saas_owned_parent_company: {
        Args: { _id: string; _table: string }
        Returns: string
      }
      saas_register_fixture_reconciliation_resource: {
        Args: {
          p_job_id: string
          p_payment_id: string
          p_subscription_id: string
        }
        Returns: boolean
      }
      saas_require_stock_case_pair: {
        Args: { _case: string; _stock: string }
        Returns: undefined
      }
      saas_seed_company_workflow: {
        Args: { _clinic: string }
        Returns: undefined
      }
      saas_shared_workflow_phase_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      saas_shared_workflow_stage_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      save_workflow_template: {
        Args: { _apply_open?: boolean; _flow_key: string; _stages: Json }
        Returns: Json
      }
      seed_default_workflow: { Args: Record<PropertyKey, never>; Returns: Json }
      set_clinic_storage_entitlement: {
        Args: {
          _active?: boolean
          _billing_provider?: string
          _bytes: number
          _clinic_id: string
          _entitlement_key: string
          _entitlement_type: string
          _external_reference?: string
          _notes?: string
          _product_code?: string
        }
        Returns: number
      }
      storage_current_clinic_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      storage_upload_has_reservation: {
        Args: { _bucket: string; _metadata: Json; _path: string }
        Returns: boolean
      }
      storage_upload_has_reservation_for_insert: {
        Args: { _bucket: string; _metadata: Json; _path: string }
        Returns: boolean
      }
      subscription_access_mode: {
        Args: { _grace_until: string; _period_end: string; _status: string }
        Returns: string
      }
      switch_company_context: { Args: { p_clinic_id: string }; Returns: Json }
      sync_company_legacy_modules: {
        Args: { _clinic_id: string }
        Returns: undefined
      }
      update_company_workflow_settings: {
        Args: { _expected_clinic?: string; _patch: Json }
        Returns: Json
      }
      update_team_member:
        | {
            Args: {
              p_category_ids?: string[]
              p_email: string
              p_full_name: string
              p_phone: string
              p_role: string
              p_user_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_additional_roles?: string[]
              p_category_ids?: string[]
              p_email: string
              p_full_name: string
              p_phone: string
              p_role: string
              p_user_id: string
            }
            Returns: Json
          }
      user_can_advance: {
        Args: { _phase_id: string; _stage_id: string; _user: string }
        Returns: boolean
      }
      user_can_use_company_session: {
        Args: { _clinic_id: string; _session_type: string }
        Returns: boolean
      }
      validate_company_invite_code: {
        Args: { p_invite_code: string }
        Returns: Json
      }
      verify_private_file_rotation: {
        Args: {
          _hash: string
          _job: string
          _lease: string
          _old_http_status: number
          _target: string
        }
        Returns: boolean
      }
      workflow_default_stages: { Args: { _flow_key: string }; Returns: Json }
      workflow_stage_semantic_key: {
        Args: { _name: string; _position: number }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "dentista"
        | "recepcionista"
        | "auxiliar"
        | "protetico"
        | "cadista"
        | "SOLICITANTE"
      stock_category: "zirconia" | "dissilicato" | "component" | "hygiene"
      stock_movement_type:
        | "in"
        | "out"
        | "auto_case"
        | "reverse_case"
        | "adjust"
        | "tooth_usage"
        | "tooth_usage_reverse"
        | "auto_rule"
        | "reverse_rule"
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
      app_role: [
        "admin",
        "dentista",
        "recepcionista",
        "auxiliar",
        "protetico",
        "cadista",
        "SOLICITANTE",
      ],
      stock_category: ["zirconia", "dissilicato", "component", "hygiene"],
      stock_movement_type: [
        "in",
        "out",
        "auto_case",
        "reverse_case",
        "adjust",
        "tooth_usage",
        "tooth_usage_reverse",
        "auto_rule",
        "reverse_rule",
      ],
    },
  },
} as const
