export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      tenants: {
        Row: {
          id: string
          user_id: string
          business_name: string
          slug: string
          afip_environment: 'dev' | 'prod'
          subscription_plan: string
          subscription_status: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          business_name: string
          slug: string
          afip_environment?: 'dev' | 'prod'
          subscription_plan?: string
          subscription_status?: string
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['tenants']['Insert']>
      }
      emitters: {
        Row: {
          id: string
          tenant_id: string
          cuit: string
          legal_name: string
          trade_name: string | null
          iva_condition: string
          address: string | null
          punto_venta: number
          iibb: string | null
          start_date: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          cuit: string
          legal_name: string
          trade_name?: string | null
          iva_condition: string
          address?: string | null
          punto_venta?: number
          iibb?: string | null
          start_date?: string | null
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['emitters']['Insert']>
      }
      afip_credentials: {
        Row: {
          id: string
          tenant_id: string
          cert_pem: string | null
          key_pem: string | null
          use_sdk_sandbox: boolean
          ta_token: string | null
          ta_sign: string | null
          ta_expires_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          cert_pem?: string | null
          key_pem?: string | null
          use_sdk_sandbox?: boolean
          ta_token?: string | null
          ta_sign?: string | null
          ta_expires_at?: string | null
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['afip_credentials']['Insert']>
      }
      customers: {
        Row: {
          id: string
          tenant_id: string
          name: string
          doc_type: number
          doc_number: string
          iva_condition: string
          email: string | null
          address: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          name: string
          doc_type: number
          doc_number: string
          iva_condition: string
          email?: string | null
          address?: string | null
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['customers']['Insert']>
      }
      invoices: {
        Row: {
          id: string
          tenant_id: string
          customer_id: string | null
          voucher_type: number
          punto_venta: number
          number: number | null
          concept: number
          status: string
          net_amount: number
          iva_amount: number
          total_amount: number
          cae: string | null
          cae_due: string | null
          pdf_url: string | null
          qr_data: string | null
          related_invoice_id: string | null
          notes: string | null
          afip_response: Json | null
          issued_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          tenant_id: string
          customer_id?: string | null
          voucher_type: number
          punto_venta: number
          number?: number | null
          concept?: number
          status?: string
          net_amount?: number
          iva_amount?: number
          total_amount?: number
          cae?: string | null
          cae_due?: string | null
          pdf_url?: string | null
          qr_data?: string | null
          related_invoice_id?: string | null
          notes?: string | null
          afip_response?: Json | null
          issued_at?: string | null
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['invoices']['Insert']>
      }
      invoice_items: {
        Row: {
          id: string
          invoice_id: string
          description: string
          quantity: number
          unit_price: number
          iva_rate_id: number
          net_amount: number
          iva_amount: number
          total_amount: number
          sort_order: number
        }
        Insert: {
          id?: string
          invoice_id: string
          description: string
          quantity?: number
          unit_price?: number
          iva_rate_id?: number
          net_amount?: number
          iva_amount?: number
          total_amount?: number
          sort_order?: number
        }
        Update: Partial<Database['public']['Tables']['invoice_items']['Insert']>
      }
    }
  }
}
