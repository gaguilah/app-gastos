export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      abonos_deuda: {
        Row: {
          created_at: string;
          deuda_id: string;
          fecha: string;
          id: string;
          modo: string | null;
          nota: string | null;
          user_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deuda_id: string;
          fecha: string;
          id?: string;
          modo?: string | null;
          nota?: string | null;
          user_id?: string;
          valor: number;
        };
        Update: {
          created_at?: string;
          deuda_id?: string;
          fecha?: string;
          id?: string;
          modo?: string | null;
          nota?: string | null;
          user_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "abonos_deuda_deuda_id_user_id_fkey";
            columns: ["deuda_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "deudas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "abonos_deuda_deuda_id_user_id_fkey";
            columns: ["deuda_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "estado_deudas";
            referencedColumns: ["deuda_id", "user_id"];
          },
        ];
      };
      alertas_enviadas: {
        Row: {
          created_at: string;
          enviada_at: string;
          id: string;
          periodo_id: string;
          umbral: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          enviada_at?: string;
          id?: string;
          periodo_id: string;
          umbral: number;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          enviada_at?: string;
          id?: string;
          periodo_id?: string;
          umbral?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "alertas_enviadas_periodo_id_user_id_fkey";
            columns: ["periodo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "cierre_periodos";
            referencedColumns: ["periodo_id", "user_id"];
          },
          {
            foreignKeyName: "alertas_enviadas_periodo_id_user_id_fkey";
            columns: ["periodo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "disponible_periodo";
            referencedColumns: ["periodo_id", "user_id"];
          },
          {
            foreignKeyName: "alertas_enviadas_periodo_id_user_id_fkey";
            columns: ["periodo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "periodos";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      bolsas: {
        Row: {
          archivada: boolean;
          created_at: string;
          forma_pago_id: string | null;
          id: string;
          nombre: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archivada?: boolean;
          created_at?: string;
          forma_pago_id?: string | null;
          id?: string;
          nombre: string;
          user_id?: string;
        };
        Update: {
          archivada?: boolean;
          created_at?: string;
          forma_pago_id?: string | null;
          id?: string;
          nombre?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bolsas_forma_pago_id_user_id_fkey";
            columns: ["forma_pago_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "bolsas_forma_pago_id_user_id_fkey";
            columns: ["forma_pago_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
        ];
      };
      categorias: {
        Row: {
          archivada: boolean;
          clave_sistema: string | null;
          color: string | null;
          created_at: string;
          icono: string | null;
          id: string;
          nombre: string;
          padre_id: string | null;
          tipo: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archivada?: boolean;
          clave_sistema?: string | null;
          color?: string | null;
          created_at?: string;
          icono?: string | null;
          id?: string;
          nombre: string;
          padre_id?: string | null;
          tipo: string;
          user_id?: string;
        };
        Update: {
          archivada?: boolean;
          clave_sistema?: string | null;
          color?: string | null;
          created_at?: string;
          icono?: string | null;
          id?: string;
          nombre?: string;
          padre_id?: string | null;
          tipo?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categorias_padre_id_user_id_fkey";
            columns: ["padre_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "categorias_padre_id_user_id_fkey";
            columns: ["padre_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
        ];
      };
      cuotas_deuda: {
        Row: {
          created_at: string;
          deuda_id: string;
          fecha: string;
          id: string;
          numero: number;
          pagada_at: string | null;
          user_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deuda_id: string;
          fecha: string;
          id?: string;
          numero: number;
          pagada_at?: string | null;
          user_id?: string;
          valor: number;
        };
        Update: {
          created_at?: string;
          deuda_id?: string;
          fecha?: string;
          id?: string;
          numero?: number;
          pagada_at?: string | null;
          user_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "cuotas_deuda_deuda_id_user_id_fkey";
            columns: ["deuda_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "deudas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "cuotas_deuda_deuda_id_user_id_fkey";
            columns: ["deuda_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "estado_deudas";
            referencedColumns: ["deuda_id", "user_id"];
          },
        ];
      };
      deudas: {
        Row: {
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_id: string;
          created_at: string;
          dia_pago: number;
          eliminada_at: string | null;
          fecha: string;
          id: string;
          medio_id: string | null;
          nota: string | null;
          num_cuotas: number;
          persona_id: string;
          titulo: string | null;
          total_pagar: number;
          user_id: string;
          valor_cuota: number;
        };
        ComputedFields: never;
        Insert: {
          afecta_presupuesto?: boolean;
          bolsa_id?: string | null;
          canal_id?: string | null;
          categoria_id: string;
          created_at?: string;
          dia_pago: number;
          eliminada_at?: string | null;
          fecha?: string;
          id?: string;
          medio_id?: string | null;
          nota?: string | null;
          num_cuotas: number;
          persona_id: string;
          titulo?: string | null;
          total_pagar: number;
          user_id?: string;
          valor_cuota: number;
        };
        Update: {
          afecta_presupuesto?: boolean;
          bolsa_id?: string | null;
          canal_id?: string | null;
          categoria_id?: string;
          created_at?: string;
          dia_pago?: number;
          eliminada_at?: string | null;
          fecha?: string;
          id?: string;
          medio_id?: string | null;
          nota?: string | null;
          num_cuotas?: number;
          persona_id?: string;
          titulo?: string | null;
          total_pagar?: number;
          user_id?: string;
          valor_cuota?: number;
        };
        Relationships: [
          {
            foreignKeyName: "deudas_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "bolsas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "deudas_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saldos_bolsa";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "deudas_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_bolsas";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "deudas_canal_id_user_id_fkey";
            columns: ["canal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "deudas_canal_id_user_id_fkey";
            columns: ["canal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
          {
            foreignKeyName: "deudas_categoria_id_user_id_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "deudas_categoria_id_user_id_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
          {
            foreignKeyName: "deudas_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "deudas_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
          {
            foreignKeyName: "deudas_persona_id_user_id_fkey";
            columns: ["persona_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "personas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "deudas_persona_id_user_id_fkey";
            columns: ["persona_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_personas";
            referencedColumns: ["persona_id", "user_id"];
          },
        ];
      };
      formas_pago: {
        Row: {
          archivada: boolean;
          clase: string;
          clave_sistema: string | null;
          created_at: string;
          id: string;
          nombre: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archivada?: boolean;
          clase: string;
          clave_sistema?: string | null;
          created_at?: string;
          id?: string;
          nombre: string;
          user_id?: string;
        };
        Update: {
          archivada?: boolean;
          clase?: string;
          clave_sistema?: string | null;
          created_at?: string;
          id?: string;
          nombre?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      gastos: {
        Row: {
          abono_id: string | null;
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_color: string | null;
          categoria_icono: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          cuota_id: string | null;
          descripcion: string | null;
          es_ajuste: boolean;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          lugar_id: string | null;
          medio_id: string | null;
          prestamo_id: string | null;
          regla_id: string | null;
          saldo_real: number | null;
          subcategoria_id: string | null;
          subcategoria_nombre: string | null;
          titulo: string;
          user_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          abono_id?: string | null;
          afecta_presupuesto?: boolean;
          bolsa_id?: string | null;
          canal_id?: string | null;
          categoria_color?: string | null;
          categoria_icono?: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at?: string;
          cuota_id?: string | null;
          descripcion?: string | null;
          es_ajuste?: boolean;
          estado?: string;
          fecha: string;
          fecha_programada?: string | null;
          id?: string;
          lugar_id?: string | null;
          medio_id?: string | null;
          prestamo_id?: string | null;
          regla_id?: string | null;
          saldo_real?: number | null;
          subcategoria_id?: string | null;
          subcategoria_nombre?: string | null;
          titulo: string;
          user_id?: string;
          valor: number;
        };
        Update: {
          abono_id?: string | null;
          afecta_presupuesto?: boolean;
          bolsa_id?: string | null;
          canal_id?: string | null;
          categoria_color?: string | null;
          categoria_icono?: string | null;
          categoria_id?: string;
          categoria_nombre?: string;
          created_at?: string;
          cuota_id?: string | null;
          descripcion?: string | null;
          es_ajuste?: boolean;
          estado?: string;
          fecha?: string;
          fecha_programada?: string | null;
          id?: string;
          lugar_id?: string | null;
          medio_id?: string | null;
          prestamo_id?: string | null;
          regla_id?: string | null;
          saldo_real?: number | null;
          subcategoria_id?: string | null;
          subcategoria_nombre?: string | null;
          titulo?: string;
          user_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "gastos_abono_fkey";
            columns: ["abono_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "abonos_deuda";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "bolsas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saldos_bolsa";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "gastos_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_bolsas";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "gastos_canal_id_user_id_fkey";
            columns: ["canal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_canal_id_user_id_fkey";
            columns: ["canal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
          {
            foreignKeyName: "gastos_categoria_id_user_id_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_categoria_id_user_id_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
          {
            foreignKeyName: "gastos_cuota_id_user_id_fkey";
            columns: ["cuota_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "cuotas_deuda";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_lugar_id_user_id_fkey";
            columns: ["lugar_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "lugares";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_lugar_id_user_id_fkey";
            columns: ["lugar_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_lugares";
            referencedColumns: ["lugar_id", "user_id"];
          },
          {
            foreignKeyName: "gastos_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
          {
            foreignKeyName: "gastos_prestamo_id_user_id_fkey";
            columns: ["prestamo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "estado_prestamos";
            referencedColumns: ["prestamo_id", "user_id"];
          },
          {
            foreignKeyName: "gastos_prestamo_id_user_id_fkey";
            columns: ["prestamo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "prestamos";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_regla_id_user_id_fkey";
            columns: ["regla_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "reglas_periodicas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_subcategoria_id_user_id_fkey";
            columns: ["subcategoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "gastos_subcategoria_id_user_id_fkey";
            columns: ["subcategoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
        ];
      };
      ingresos: {
        Row: {
          bolsa_id: string | null;
          categoria_color: string | null;
          categoria_icono: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          cuenta_estadisticas: boolean;
          descripcion: string | null;
          deuda_id: string | null;
          es_salario: boolean;
          fecha: string;
          id: string;
          monto_presupuesto: number | null;
          prestamo_id: string | null;
          subcategoria_id: string | null;
          subcategoria_nombre: string | null;
          suma_presupuesto: boolean;
          titulo: string;
          user_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          bolsa_id?: string | null;
          categoria_color?: string | null;
          categoria_icono?: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at?: string;
          cuenta_estadisticas?: boolean;
          descripcion?: string | null;
          deuda_id?: string | null;
          es_salario?: boolean;
          fecha: string;
          id?: string;
          monto_presupuesto?: number | null;
          prestamo_id?: string | null;
          subcategoria_id?: string | null;
          subcategoria_nombre?: string | null;
          suma_presupuesto?: boolean;
          titulo: string;
          user_id?: string;
          valor: number;
        };
        Update: {
          bolsa_id?: string | null;
          categoria_color?: string | null;
          categoria_icono?: string | null;
          categoria_id?: string;
          categoria_nombre?: string;
          created_at?: string;
          cuenta_estadisticas?: boolean;
          descripcion?: string | null;
          deuda_id?: string | null;
          es_salario?: boolean;
          fecha?: string;
          id?: string;
          monto_presupuesto?: number | null;
          prestamo_id?: string | null;
          subcategoria_id?: string | null;
          subcategoria_nombre?: string | null;
          suma_presupuesto?: boolean;
          titulo?: string;
          user_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "ingresos_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "bolsas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saldos_bolsa";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_bolsas";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_categoria_id_user_id_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_categoria_id_user_id_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_deuda_id_user_id_fkey";
            columns: ["deuda_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "deudas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_deuda_id_user_id_fkey";
            columns: ["deuda_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "estado_deudas";
            referencedColumns: ["deuda_id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_prestamo_id_user_id_fkey";
            columns: ["prestamo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "estado_prestamos";
            referencedColumns: ["prestamo_id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_prestamo_id_user_id_fkey";
            columns: ["prestamo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "prestamos";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_subcategoria_id_user_id_fkey";
            columns: ["subcategoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "ingresos_subcategoria_id_user_id_fkey";
            columns: ["subcategoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
        ];
      };
      lugares: {
        Row: {
          archivado: boolean;
          created_at: string;
          id: string;
          nombre: string;
          nombre_normalizado: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archivado?: boolean;
          created_at?: string;
          id?: string;
          nombre: string;
          nombre_normalizado?: never;
          user_id?: string;
        };
        Update: {
          archivado?: boolean;
          created_at?: string;
          id?: string;
          nombre?: string;
          nombre_normalizado?: never;
          user_id?: string;
        };
        Relationships: [];
      };
      metas_ahorro: {
        Row: {
          bolsa_id: string;
          created_at: string;
          eliminada_at: string | null;
          fecha_final: string;
          icono: string;
          id: string;
          monto_meta: number;
          nombre: string;
          pausada: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bolsa_id: string;
          created_at?: string;
          eliminada_at?: string | null;
          fecha_final: string;
          icono?: string;
          id?: string;
          monto_meta: number;
          nombre: string;
          pausada?: boolean;
          user_id?: string;
        };
        Update: {
          bolsa_id?: string;
          created_at?: string;
          eliminada_at?: string | null;
          fecha_final?: string;
          icono?: string;
          id?: string;
          monto_meta?: number;
          nombre?: string;
          pausada?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "metas_ahorro_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "bolsas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "metas_ahorro_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saldos_bolsa";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "metas_ahorro_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_bolsas";
            referencedColumns: ["bolsa_id", "user_id"];
          },
        ];
      };
      movimientos_bolsa: {
        Row: {
          afecta_presupuesto: boolean;
          bolsa_id: string;
          created_at: string;
          enlace_id: string | null;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          medio_id: string | null;
          meta_id: string | null;
          nota: string | null;
          origen_sobrante: string | null;
          periodo_origen_id: string | null;
          regla_aporte_id: string | null;
          saldo_real: number | null;
          sentido: string;
          tipo: string;
          user_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          afecta_presupuesto?: boolean;
          bolsa_id: string;
          created_at?: string;
          enlace_id?: string | null;
          estado?: string;
          fecha: string;
          fecha_programada?: string | null;
          id?: string;
          medio_id?: string | null;
          meta_id?: string | null;
          nota?: string | null;
          origen_sobrante?: string | null;
          periodo_origen_id?: string | null;
          regla_aporte_id?: string | null;
          saldo_real?: number | null;
          sentido: string;
          tipo: string;
          user_id?: string;
          valor: number;
        };
        Update: {
          afecta_presupuesto?: boolean;
          bolsa_id?: string;
          created_at?: string;
          enlace_id?: string | null;
          estado?: string;
          fecha?: string;
          fecha_programada?: string | null;
          id?: string;
          medio_id?: string | null;
          meta_id?: string | null;
          nota?: string | null;
          origen_sobrante?: string | null;
          periodo_origen_id?: string | null;
          regla_aporte_id?: string | null;
          saldo_real?: number | null;
          sentido?: string;
          tipo?: string;
          user_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "movimientos_bolsa_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "bolsas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saldos_bolsa";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_bolsas";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_enlace_id_user_id_fkey";
            columns: ["enlace_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "destinos_sobrante";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_enlace_id_user_id_fkey";
            columns: ["enlace_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "movimientos_bolsa";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_meta_id_user_id_fkey";
            columns: ["meta_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "metas_ahorro";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_periodo_origen_fkey";
            columns: ["periodo_origen_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "cierre_periodos";
            referencedColumns: ["periodo_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_periodo_origen_fkey";
            columns: ["periodo_origen_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "disponible_periodo";
            referencedColumns: ["periodo_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_periodo_origen_fkey";
            columns: ["periodo_origen_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "periodos";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_regla_aporte_id_user_id_fkey";
            columns: ["regla_aporte_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "reglas_aporte";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      pares_distintos: {
        Row: {
          a_id: string;
          b_id: string;
          created_at: string;
          entidad: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          a_id: string;
          b_id: string;
          created_at?: string;
          entidad: string;
          id?: string;
          user_id?: string;
        };
        Update: {
          a_id?: string;
          b_id?: string;
          created_at?: string;
          entidad?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      perfiles: {
        Row: {
          categoria_salario_id: string | null;
          created_at: string;
          dia_inicio: number;
          id: string;
          idioma: string;
          nombre: string | null;
          presupuesto_salario_base: number;
          salario_base: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          categoria_salario_id?: string | null;
          created_at?: string;
          dia_inicio?: number;
          id?: string;
          idioma?: string;
          nombre?: string | null;
          presupuesto_salario_base?: number;
          salario_base?: number;
          user_id?: string;
        };
        Update: {
          categoria_salario_id?: string | null;
          created_at?: string;
          dia_inicio?: number;
          id?: string;
          idioma?: string;
          nombre?: string | null;
          presupuesto_salario_base?: number;
          salario_base?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "perfiles_categoria_salario_fkey";
            columns: ["categoria_salario_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "perfiles_categoria_salario_fkey";
            columns: ["categoria_salario_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
        ];
      };
      periodos: {
        Row: {
          cerrado_at: string | null;
          created_at: string;
          fecha_fin: string;
          fecha_inicio: string;
          id: string;
          recerrado_at: string | null;
          resumen: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cerrado_at?: string | null;
          created_at?: string;
          fecha_fin: string;
          fecha_inicio: string;
          id?: string;
          recerrado_at?: string | null;
          resumen?: Json | null;
          user_id?: string;
        };
        Update: {
          cerrado_at?: string | null;
          created_at?: string;
          fecha_fin?: string;
          fecha_inicio?: string;
          id?: string;
          recerrado_at?: string | null;
          resumen?: Json | null;
          user_id?: string;
        };
        Relationships: [];
      };
      personas: {
        Row: {
          archivada: boolean;
          categoria_id: string | null;
          created_at: string;
          id: string;
          nombre: string;
          nombre_normalizado: string | null;
          tipo: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archivada?: boolean;
          categoria_id?: string | null;
          created_at?: string;
          id?: string;
          nombre: string;
          nombre_normalizado?: never;
          tipo: string;
          user_id?: string;
        };
        Update: {
          archivada?: boolean;
          categoria_id?: string | null;
          created_at?: string;
          id?: string;
          nombre?: string;
          nombre_normalizado?: never;
          tipo?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "personas_categoria_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "personas_categoria_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
        ];
      };
      prestamos: {
        Row: {
          created_at: string;
          fecha: string;
          fecha_acordada: string | null;
          id: string;
          monto: number;
          no_recuperado: boolean;
          nota: string | null;
          persona_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          fecha: string;
          fecha_acordada?: string | null;
          id?: string;
          monto: number;
          no_recuperado?: boolean;
          nota?: string | null;
          persona_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          fecha?: string;
          fecha_acordada?: string | null;
          id?: string;
          monto?: number;
          no_recuperado?: boolean;
          nota?: string | null;
          persona_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "prestamos_persona_id_user_id_fkey";
            columns: ["persona_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "personas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "prestamos_persona_id_user_id_fkey";
            columns: ["persona_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_personas";
            referencedColumns: ["persona_id", "user_id"];
          },
        ];
      };
      reglas_aporte: {
        Row: {
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          created_at: string;
          dia: number | null;
          frecuencia: string;
          id: string;
          medio_id: string | null;
          meta_id: string;
          pausada: boolean;
          proxima_fecha: string;
          user_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          afecta_presupuesto?: boolean;
          bolsa_id?: string | null;
          created_at?: string;
          dia?: number | null;
          frecuencia: string;
          id?: string;
          medio_id?: string | null;
          meta_id: string;
          pausada?: boolean;
          proxima_fecha: string;
          user_id?: string;
          valor: number;
        };
        Update: {
          afecta_presupuesto?: boolean;
          bolsa_id?: string | null;
          created_at?: string;
          dia?: number | null;
          frecuencia?: string;
          id?: string;
          medio_id?: string | null;
          meta_id?: string;
          pausada?: boolean;
          proxima_fecha?: string;
          user_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "reglas_aporte_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "bolsas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "reglas_aporte_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saldos_bolsa";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_aporte_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_bolsas";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_aporte_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "reglas_aporte_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_aporte_meta_id_user_id_fkey";
            columns: ["meta_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "metas_ahorro";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      reglas_periodicas: {
        Row: {
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_id: string;
          created_at: string;
          descripcion: string | null;
          dia: number | null;
          eliminada_at: string | null;
          fecha_inicio: string;
          frecuencia: string;
          id: string;
          intervalo: number;
          lugar_id: string | null;
          medio_id: string | null;
          pausada: boolean;
          proxima_fecha: string;
          repeticiones: number | null;
          subcategoria_id: string | null;
          titulo: string;
          user_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          afecta_presupuesto?: boolean;
          bolsa_id?: string | null;
          canal_id?: string | null;
          categoria_id: string;
          created_at?: string;
          descripcion?: string | null;
          dia?: number | null;
          eliminada_at?: string | null;
          fecha_inicio: string;
          frecuencia: string;
          id?: string;
          intervalo?: number;
          lugar_id?: string | null;
          medio_id?: string | null;
          pausada?: boolean;
          proxima_fecha: string;
          repeticiones?: number | null;
          subcategoria_id?: string | null;
          titulo: string;
          user_id?: string;
          valor: number;
        };
        Update: {
          afecta_presupuesto?: boolean;
          bolsa_id?: string | null;
          canal_id?: string | null;
          categoria_id?: string;
          created_at?: string;
          descripcion?: string | null;
          dia?: number | null;
          eliminada_at?: string | null;
          fecha_inicio?: string;
          frecuencia?: string;
          id?: string;
          intervalo?: number;
          lugar_id?: string | null;
          medio_id?: string | null;
          pausada?: boolean;
          proxima_fecha?: string;
          repeticiones?: number | null;
          subcategoria_id?: string | null;
          titulo?: string;
          user_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "reglas_periodicas_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "bolsas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saldos_bolsa";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_bolsas";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_canal_id_user_id_fkey";
            columns: ["canal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_canal_id_user_id_fkey";
            columns: ["canal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_categoria_id_user_id_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_categoria_id_user_id_fkey";
            columns: ["categoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_lugar_id_user_id_fkey";
            columns: ["lugar_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "lugares";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_lugar_id_user_id_fkey";
            columns: ["lugar_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_lugares";
            referencedColumns: ["lugar_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "formas_pago";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_medio_id_user_id_fkey";
            columns: ["medio_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_formas_pago";
            referencedColumns: ["forma_pago_id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_subcategoria_id_user_id_fkey";
            columns: ["subcategoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categorias";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "reglas_periodicas_subcategoria_id_user_id_fkey";
            columns: ["subcategoria_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_categorias";
            referencedColumns: ["categoria_id", "user_id"];
          },
        ];
      };
      suscripciones_push: {
        Row: {
          claves: NonNullable<Json>;
          created_at: string;
          dispositivo: string | null;
          endpoint: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          claves: NonNullable<Json>;
          created_at?: string;
          dispositivo?: string | null;
          endpoint: string;
          id?: string;
          user_id?: string;
        };
        Update: {
          claves?: NonNullable<Json>;
          created_at?: string;
          dispositivo?: string | null;
          endpoint?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      cierre_periodos: {
        Row: {
          cerrado_at: string | null;
          destinado_presupuesto: number | null;
          destinado_salario: number | null;
          disponible: number | null;
          excedido: number | null;
          fecha_fin: string;
          fecha_inicio: string;
          no_destinado_presupuesto: number | null;
          no_destinado_salario: number | null;
          periodo_id: string;
          presupuesto: number | null;
          recerrado_at: string | null;
          salario: number | null;
          salario_presupuesto: number | null;
          sobrante_presupuesto: number | null;
          sobrante_salario: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      destinos_sobrante: {
        Row: {
          bolsa_id: string;
          destino_nombre: string | null;
          fecha: string;
          id: string;
          meta_icono: string | null;
          meta_id: string | null;
          nota: string | null;
          origen: string | null;
          periodo_id: string | null;
          user_id: string;
          valor: number;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "movimientos_bolsa_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "bolsas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "saldos_bolsa";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_bolsa_id_user_id_fkey";
            columns: ["bolsa_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_bolsas";
            referencedColumns: ["bolsa_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_meta_id_user_id_fkey";
            columns: ["meta_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "metas_ahorro";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_periodo_origen_fkey";
            columns: ["periodo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "cierre_periodos";
            referencedColumns: ["periodo_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_periodo_origen_fkey";
            columns: ["periodo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "disponible_periodo";
            referencedColumns: ["periodo_id", "user_id"];
          },
          {
            foreignKeyName: "movimientos_bolsa_periodo_origen_fkey";
            columns: ["periodo_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "periodos";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      deudas_lista: {
        Row: {
          abonos: number | null;
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          canal_nombre: string | null;
          categoria_id: string;
          created_at: string;
          cuotas_pagadas: number | null;
          dia_pago: number;
          estado: string | null;
          fecha: string;
          fecha_ultima_cuota: string | null;
          id: string;
          medio_id: string | null;
          nota: string | null;
          num_cuotas: number;
          origen_nombre: string | null;
          pagado_cuotas: number | null;
          persona_id: string;
          persona_nombre: string;
          por_confirmar: number | null;
          proxima_cuota: string | null;
          recibidos: number | null;
          saldo: number | null;
          tipo: string | null;
          titulo: string | null;
          total_pagar: number;
          valor_cuota: number;
          valor_proxima: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      disponible_periodo: {
        Row: {
          aportes_presupuesto: number | null;
          disponible: number | null;
          fecha_fin: string;
          fecha_inicio: string;
          gastado: number | null;
          ingresos_presupuesto: number | null;
          periodo_id: string;
          presupuesto: number | null;
          salario: number | null;
          salario_presupuesto: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      estado_deudas: {
        Row: {
          abonos: number | null;
          cuotas_pagadas: number | null;
          deuda_id: string;
          estado: string | null;
          fecha_ultima_cuota: string | null;
          num_cuotas: number;
          pagado_cuotas: number | null;
          persona_id: string;
          proxima_cuota: string | null;
          saldo: number | null;
          total_pagar: number;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "deudas_persona_id_user_id_fkey";
            columns: ["persona_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "personas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "deudas_persona_id_user_id_fkey";
            columns: ["persona_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_personas";
            referencedColumns: ["persona_id", "user_id"];
          },
        ];
      };
      estado_prestamos: {
        Row: {
          cobrado: number | null;
          estado: string | null;
          fecha: string;
          fecha_acordada: string | null;
          monto: number;
          no_recuperado: boolean;
          persona_id: string;
          prestamo_id: string;
          saldo: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "prestamos_persona_id_user_id_fkey";
            columns: ["persona_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "personas";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "prestamos_persona_id_user_id_fkey";
            columns: ["persona_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uso_personas";
            referencedColumns: ["persona_id", "user_id"];
          },
        ];
      };
      movimientos_de_bolsa: {
        Row: {
          afecta_presupuesto: boolean | null;
          bolsa_id: string | null;
          contraparte: string | null;
          created_at: string | null;
          fecha: string | null;
          id: string | null;
          medio_id: string | null;
          meta_id: string | null;
          tipo: string | null;
          titulo: string | null;
          user_id: string | null;
          valor: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      prestamos_lista: {
        Row: {
          bolsa_id: string | null;
          canal_id: string | null;
          canal_nombre: string | null;
          cobrado: number | null;
          cobros: number | null;
          created_at: string;
          estado: string | null;
          fecha: string;
          fecha_acordada: string | null;
          gasto_id: string | null;
          id: string;
          medio_id: string | null;
          monto: number;
          no_recuperado: boolean;
          nota: string | null;
          origen_nombre: string | null;
          persona_id: string;
          persona_nombre: string;
          saldo: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      reglas_periodicas_estado: {
        Row: {
          bolsa_id: string | null;
          canal_id: string | null;
          canal_nombre: string | null;
          categoria_color: string | null;
          categoria_icono: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          descripcion: string | null;
          dia: number | null;
          fecha_inicio: string;
          frecuencia: string;
          hechas: number | null;
          id: string;
          intervalo: number;
          lugar_id: string | null;
          lugar_nombre: string | null;
          medio_id: string | null;
          origen_nombre: string | null;
          pausada: boolean;
          pendientes: number | null;
          proxima_fecha: string;
          repeticiones: number | null;
          subcategoria_id: string | null;
          terminada: boolean | null;
          titulo: string;
          valor: number;
        };
        ComputedFields: never;
        Relationships: [];
      };
      saldos_bolsa: {
        Row: {
          bolsa_id: string;
          saldo: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bolsa_id?: string | null;
          saldo?: never;
          user_id?: string | null;
        };
        Update: {
          bolsa_id?: string | null;
          saldo?: never;
          user_id?: string | null;
        };
        Relationships: [];
      };
      uso_bolsas: {
        Row: {
          bolsa_id: string;
          en_uso_por_reglas: boolean | null;
          ultimo: string | null;
          ultimo_tipo: string | null;
          ultimo_titulo: string | null;
          user_id: string;
          usos: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      uso_categorias: {
        Row: {
          categoria_id: string;
          ultimo: string | null;
          user_id: string;
          usos: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      uso_formas_pago: {
        Row: {
          forma_pago_id: string;
          ultimo: string | null;
          user_id: string;
          usos: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      uso_lugares: {
        Row: {
          lugar_id: string;
          ultimo: string | null;
          user_id: string;
          usos: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      uso_personas: {
        Row: {
          persona_id: string;
          ultimo: string | null;
          user_id: string;
          usos: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      advertencia_sobrante: { Args: { p_fecha: string }; Returns: boolean };
      ajustar_saldo: {
        Args: { p_bolsa_id: string; p_fecha?: string; p_nota?: string; p_saldo_real: number };
        Returns: string;
      };
      aportar_meta: {
        Args: {
          p_afecta_presupuesto?: boolean;
          p_bolsa_id?: string;
          p_fecha?: string;
          p_medio_id?: string;
          p_meta_id: string;
          p_nota?: string;
          p_valor: number;
        };
        Returns: string;
      };
      aporte_pendiente: {
        Args: { p_movimiento_id: string };
        Returns: {
          afecta_presupuesto: boolean;
          bolsa_id: string;
          created_at: string;
          enlace_id: string | null;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          medio_id: string | null;
          meta_id: string | null;
          nota: string | null;
          origen_sobrante: string | null;
          periodo_origen_id: string | null;
          regla_aporte_id: string | null;
          saldo_real: number | null;
          sentido: string;
          tipo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "movimientos_bolsa";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      asegurar_periodos: {
        Args: { p_hoy?: string };
        Returns: {
          cerrado_at: string | null;
          created_at: string;
          fecha_fin: string;
          fecha_inicio: string;
          id: string;
          recerrado_at: string | null;
          resumen: Json | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "periodos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      asegurar_periodos_de: {
        Args: { p_hoy: string; p_user_id: string };
        Returns: {
          cerrado_at: string | null;
          created_at: string;
          fecha_fin: string;
          fecha_inicio: string;
          id: string;
          recerrado_at: string | null;
          resumen: Json | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "periodos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      bolsa_activa: {
        Args: { p_bolsa_id: string };
        Returns: {
          archivada: boolean;
          created_at: string;
          forma_pago_id: string | null;
          id: string;
          nombre: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "bolsas";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      bolsa_en_uso_por_reglas: { Args: { p_bolsa_id: string }; Returns: boolean };
      buscar_gastos: {
        Args: {
          p_categorias?: string[];
          p_desde: string;
          p_desplazamiento?: number;
          p_formas?: string[];
          p_hasta: string;
          p_limite?: number;
          p_lugar?: string;
          p_monto_max?: number;
          p_monto_min?: number;
          p_orden?: string;
          p_texto?: string;
        };
        Returns: {
          bolsa_id: string;
          canal_id: string;
          canal_nombre: string;
          categoria_color: string;
          categoria_icono: string;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          cuota_numero: number;
          de_otro_modulo: boolean;
          descripcion: string;
          deuda_id: string;
          entidad_nombre: string;
          es_ajuste: boolean;
          estado: string;
          fecha: string;
          id: string;
          lugar_id: string;
          lugar_nombre: string;
          medio_id: string;
          num_cuotas: number;
          origen_nombre: string;
          prestamo_id: string;
          regla_frecuencia: string;
          regla_id: string;
          subcategoria_id: string;
          subcategoria_nombre: string;
          titulo: string;
          total_filas: number;
          total_gastos: number;
          total_valor: number;
          valor: number;
        }[];
      };
      calcular_periodo: {
        Args: { p_dia: number; p_hoy: string };
        Returns: {
          fecha_fin: string;
          fecha_inicio: string;
        }[];
      };
      categoria_salario_de: { Args: { p_user_id: string }; Returns: string };
      categoria_sistema: { Args: { p_clave: string }; Returns: string };
      cerrar_periodo: {
        Args: { p_periodo_id: string };
        Returns: {
          cerrado_at: string | null;
          created_at: string;
          fecha_fin: string;
          fecha_inicio: string;
          id: string;
          recerrado_at: string | null;
          resumen: Json | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "periodos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      cerrar_periodos_de: { Args: { p_hoy: string; p_user_id: string }; Returns: number };
      configurar_salario: {
        Args: {
          p_actual?: boolean;
          p_categoria_id?: string;
          p_hoy?: string;
          p_presupuesto: number;
          p_salario: number;
        };
        Returns: undefined;
      };
      confirmar_aporte: {
        Args: {
          p_afecta_presupuesto?: boolean;
          p_en_adelante?: boolean;
          p_movimiento_id: string;
          p_valor?: number;
        };
        Returns: {
          afecta_presupuesto: boolean;
          bolsa_id: string;
          created_at: string;
          enlace_id: string | null;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          medio_id: string | null;
          meta_id: string | null;
          nota: string | null;
          origen_sobrante: string | null;
          periodo_origen_id: string | null;
          regla_aporte_id: string | null;
          saldo_real: number | null;
          sentido: string;
          tipo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "movimientos_bolsa";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      confirmar_cuota: {
        Args: {
          p_bolsa_id?: string;
          p_canal_id?: string;
          p_gasto_id: string;
          p_hoy?: string;
          p_medio_id?: string;
          p_valor?: number;
        };
        Returns: {
          abono_id: string | null;
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_color: string | null;
          categoria_icono: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          cuota_id: string | null;
          descripcion: string | null;
          es_ajuste: boolean;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          lugar_id: string | null;
          medio_id: string | null;
          prestamo_id: string | null;
          regla_id: string | null;
          saldo_real: number | null;
          subcategoria_id: string | null;
          subcategoria_nombre: string | null;
          titulo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "gastos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      confirmar_gasto_pendiente: {
        Args: { p_en_adelante?: boolean; p_gasto_id: string; p_valor?: number };
        Returns: {
          abono_id: string | null;
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_color: string | null;
          categoria_icono: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          cuota_id: string | null;
          descripcion: string | null;
          es_ajuste: boolean;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          lugar_id: string | null;
          medio_id: string | null;
          prestamo_id: string | null;
          regla_id: string | null;
          saldo_real: number | null;
          subcategoria_id: string | null;
          subcategoria_nombre: string | null;
          titulo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "gastos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      crear_bolsa: {
        Args: { p_fecha?: string; p_nombre: string; p_saldo_inicial?: number };
        Returns: string;
      };
      crear_lugar: {
        Args: { p_nombre: string };
        Returns: {
          estado: string;
          id: string;
        }[];
      };
      crear_meta: {
        Args: {
          p_afecta_presupuesto?: boolean;
          p_bolsa_id?: string;
          p_dia?: number;
          p_fecha_final: string;
          p_frecuencia?: string;
          p_hoy?: string;
          p_icono: string;
          p_medio_id?: string;
          p_monto: number;
          p_nombre: string;
          p_saldo_inicial?: number;
          p_valor?: number;
        };
        Returns: string;
      };
      crear_persona: {
        Args: { p_nombre: string; p_tipo?: string };
        Returns: {
          estado: string;
          id: string;
        }[];
      };
      crear_salario_en: { Args: { p_inicio: string; p_user_id: string }; Returns: string };
      cuotas_por_confirmar: {
        Args: Record<PropertyKey, never>;
        Returns: {
          afecta_presupuesto: boolean;
          bolsa_id: string;
          canal_id: string;
          canal_nombre: string;
          deuda_id: string;
          fecha: string;
          id: string;
          medio_id: string;
          num_cuotas: number;
          numero: number;
          origen_nombre: string;
          persona_nombre: string;
          saldo: number;
          titulo: string;
          valor: number;
        }[];
      };
      deshacer_cuota: { Args: { p_gasto_id: string; p_hoy?: string }; Returns: string };
      destinar_sobrante: {
        Args: {
          p_bolsa_id?: string;
          p_fecha?: string;
          p_meta_id?: string;
          p_nota?: string;
          p_origen: string;
          p_periodo_id: string;
          p_valor: number;
        };
        Returns: string;
      };
      dia_en_mes: { Args: { p_dia: number; p_mes: string }; Returns: string };
      editar_aporte: {
        Args: {
          p_afecta_presupuesto?: boolean;
          p_fecha: string;
          p_movimiento_id: string;
          p_nota?: string;
          p_valor: number;
        };
        Returns: {
          afecta_presupuesto: boolean;
          bolsa_id: string;
          created_at: string;
          enlace_id: string | null;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          medio_id: string | null;
          meta_id: string | null;
          nota: string | null;
          origen_sobrante: string | null;
          periodo_origen_id: string | null;
          regla_aporte_id: string | null;
          saldo_real: number | null;
          sentido: string;
          tipo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "movimientos_bolsa";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      editar_cobro: {
        Args: {
          p_bolsa_id?: string;
          p_fecha: string;
          p_hoy?: string;
          p_ingreso_id: string;
          p_suma_presupuesto?: boolean;
          p_valor: number;
        };
        Returns: string;
      };
      editar_destino: { Args: { p_movimiento_id: string; p_valor: number }; Returns: undefined };
      editar_meta: {
        Args: {
          p_afecta_presupuesto?: boolean;
          p_bolsa_id?: string;
          p_dia?: number;
          p_fecha_final: string;
          p_frecuencia?: string;
          p_hoy?: string;
          p_icono: string;
          p_medio_id?: string;
          p_meta_id: string;
          p_monto: number;
          p_nombre: string;
          p_valor?: number;
        };
        Returns: undefined;
      };
      editar_retiro: {
        Args: { p_fecha: string; p_motivo?: string; p_movimiento_id: string; p_valor: number };
        Returns: {
          afecta_presupuesto: boolean;
          bolsa_id: string;
          created_at: string;
          enlace_id: string | null;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          medio_id: string | null;
          meta_id: string | null;
          nota: string | null;
          origen_sobrante: string | null;
          periodo_origen_id: string | null;
          regla_aporte_id: string | null;
          saldo_real: number | null;
          sentido: string;
          tipo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "movimientos_bolsa";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      editar_salario: {
        Args: {
          p_desde_ahora?: boolean;
          p_ingreso_id: string;
          p_monto_presupuesto: number;
          p_valor: number;
        };
        Returns: {
          bolsa_id: string | null;
          categoria_color: string | null;
          categoria_icono: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          cuenta_estadisticas: boolean;
          descripcion: string | null;
          deuda_id: string | null;
          es_salario: boolean;
          fecha: string;
          id: string;
          monto_presupuesto: number | null;
          prestamo_id: string | null;
          subcategoria_id: string | null;
          subcategoria_nombre: string | null;
          suma_presupuesto: boolean;
          titulo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "ingresos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      eliminar_abono: { Args: { p_abono_id: string; p_hoy?: string }; Returns: undefined };
      eliminar_aporte: { Args: { p_movimiento_id: string }; Returns: undefined };
      eliminar_bolsa: {
        Args: { p_bolsa_id: string; p_destino?: string; p_fecha?: string };
        Returns: string;
      };
      eliminar_categoria: { Args: { p_id: string }; Returns: string };
      eliminar_cobro: { Args: { p_ingreso_id: string }; Returns: undefined };
      eliminar_destino: { Args: { p_movimiento_id: string }; Returns: undefined };
      eliminar_deuda: { Args: { p_deuda_id: string }; Returns: undefined };
      eliminar_forma_pago: { Args: { p_id: string }; Returns: string };
      eliminar_gasto: { Args: { p_id: string }; Returns: undefined };
      eliminar_lugar: { Args: { p_id: string }; Returns: string };
      eliminar_meta: {
        Args: { p_bolsa_id?: string; p_fecha?: string; p_meta_id: string };
        Returns: undefined;
      };
      eliminar_persona: { Args: { p_id: string }; Returns: string };
      eliminar_prestamo: { Args: { p_prestamo_id: string }; Returns: undefined };
      eliminar_recibido: { Args: { p_deuda_id: string }; Returns: undefined };
      eliminar_regla: { Args: { p_regla_id: string }; Returns: undefined };
      eliminar_retiro: { Args: { p_movimiento_id: string }; Returns: undefined };
      error_origen: {
        Args: {
          p_bolsa_ant?: string;
          p_bolsa_id: string;
          p_canal_ant?: string;
          p_canal_id: string;
          p_medio_ant?: string;
          p_medio_id: string;
        };
        Returns: string;
      };
      estado_metas: {
        Args: { p_hoy?: string };
        Returns: {
          aporte_sugerido: number;
          aportes_restantes: number;
          estado: string;
          fecha_final: string;
          fecha_proyectada: string;
          meta_id: string;
          monto_meta: number;
          nombre: string;
          ritmo_ideal: number;
          saldo: number;
          user_id: string;
        }[];
      };
      exigir_clase_forma_pago: {
        Args: { p_clase: string; p_forma_pago_id: string; p_user_id: string };
        Returns: undefined;
      };
      exigir_datos_meta: {
        Args: { p_fecha_final: string; p_hoy: string; p_monto: number };
        Returns: undefined;
      };
      exigir_datos_salario: {
        Args: { p_presupuesto: number; p_salario: number };
        Returns: undefined;
      };
      exigir_nombre_bolsa_libre: {
        Args: { p_excepto?: string; p_nombre: string };
        Returns: undefined;
      };
      exigir_origen_aporte: {
        Args: { p_afecta: boolean; p_bolsa_id: string; p_medio_id: string };
        Returns: undefined;
      };
      exigir_tipo_categoria: {
        Args: { p_categoria_id: string; p_tipo: string; p_user_id: string };
        Returns: undefined;
      };
      exigir_valor: { Args: { p_cero?: boolean; p_valor: number }; Returns: undefined };
      fecha_serie: {
        Args: {
          p_dia: number;
          p_frecuencia: string;
          p_inicio: string;
          p_intervalo: number;
          p_n: number;
        };
        Returns: string;
      };
      fin_periodo_desde: { Args: { p_dia: number; p_inicio: string }; Returns: string };
      gasto_editable: {
        Args: { p_ajuste?: boolean; p_id: string };
        Returns: {
          abono_id: string | null;
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_color: string | null;
          categoria_icono: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          cuota_id: string | null;
          descripcion: string | null;
          es_ajuste: boolean;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          lugar_id: string | null;
          medio_id: string | null;
          prestamo_id: string | null;
          regla_id: string | null;
          saldo_real: number | null;
          subcategoria_id: string | null;
          subcategoria_nombre: string | null;
          titulo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "gastos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      gastos_reporte: {
        Args: { p_periodo_id: string };
        Returns: {
          canal_nombre: string;
          categoria_nombre: string;
          descripcion: string;
          fecha: string;
          lugar_nombre: string;
          origen_nombre: string;
          subcategoria_nombre: string;
          titulo: string;
          valor: number;
        }[];
      };
      generar_aportes_de: { Args: { p_hoy: string; p_user_id: string }; Returns: number };
      generar_cuotas_de: { Args: { p_hoy: string; p_user_id: string }; Returns: number };
      generar_cuotas_deuda: { Args: { p_deuda_id: string; p_hoy?: string }; Returns: number };
      generar_pendientes_regla: { Args: { p_hoy?: string; p_regla_id: string }; Returns: number };
      generar_periodicos_de: { Args: { p_hoy: string; p_user_id: string }; Returns: number };
      generar_plan_cuotas: { Args: { p_deuda_id: string }; Returns: number };
      guardar_deuda: {
        Args: {
          p_afecta_presupuesto?: boolean;
          p_bolsa_id?: string;
          p_canal_id?: string;
          p_cuotas_pagadas?: number;
          p_dia_pago: number;
          p_fecha: string;
          p_hoy?: string;
          p_id?: string;
          p_medio_id?: string;
          p_nota?: string;
          p_num_cuotas: number;
          p_persona_id?: string;
          p_persona_nombre?: string;
          p_recibido_bolsa_id?: string;
          p_recibido_suma?: boolean;
          p_recibido_valor?: number;
          p_tipo: string;
          p_titulo: string;
          p_total: number;
          p_valor_cuota: number;
        };
        Returns: string;
      };
      guardar_gasto: {
        Args: {
          p_bolsa_id?: string;
          p_canal_id?: string;
          p_categoria_id: string;
          p_descripcion?: string;
          p_fecha: string;
          p_id?: string;
          p_lugar_id?: string;
          p_lugar_nombre?: string;
          p_medio_id?: string;
          p_subcategoria_id?: string;
          p_titulo: string;
          p_valor: number;
        };
        Returns: string;
      };
      guardar_prestamo: {
        Args: {
          p_bolsa_id?: string;
          p_canal_id?: string;
          p_fecha: string;
          p_fecha_acordada?: string;
          p_hoy?: string;
          p_id?: string;
          p_medio_id?: string;
          p_nota?: string;
          p_persona_id?: string;
          p_persona_nombre?: string;
          p_valor: number;
        };
        Returns: string;
      };
      guardar_recibido: {
        Args: {
          p_bolsa_id?: string;
          p_deuda_id: string;
          p_suma_presupuesto?: boolean;
          p_valor: number;
        };
        Returns: string;
      };
      guardar_regla: {
        Args: {
          p_bolsa_id?: string;
          p_canal_id?: string;
          p_categoria_id: string;
          p_descripcion?: string;
          p_dia?: number;
          p_fecha_inicio: string;
          p_frecuencia: string;
          p_hoy?: string;
          p_id?: string;
          p_intervalo?: number;
          p_lugar_id?: string;
          p_lugar_nombre?: string;
          p_medio_id?: string;
          p_repeticiones?: number;
          p_subcategoria_id?: string;
          p_titulo: string;
          p_valor: number;
        };
        Returns: string;
      };
      hoy_bogota: { Args: Record<PropertyKey, never>; Returns: string };
      inicializar_usuario: { Args: { p_user_id: string }; Returns: undefined };
      marcar_distintos: {
        Args: { p_a: string; p_b: string; p_entidad: string };
        Returns: undefined;
      };
      marcar_no_recuperado: {
        Args: { p_no_recuperado?: boolean; p_prestamo_id: string };
        Returns: {
          created_at: string;
          fecha: string;
          fecha_acordada: string | null;
          id: string;
          monto: number;
          no_recuperado: boolean;
          nota: string | null;
          persona_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "prestamos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      meta_vigente: {
        Args: { p_meta_id: string };
        Returns: {
          bolsa_id: string;
          created_at: string;
          eliminada_at: string | null;
          fecha_final: string;
          icono: string;
          id: string;
          monto_meta: number;
          nombre: string;
          pausada: boolean;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "metas_ahorro";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      no_destinado: { Args: { p_origen: string; p_periodo_id: string }; Returns: number };
      normalizar_nombre: { Args: { texto: string }; Returns: string };
      omitir_aporte: {
        Args: { p_movimiento_id: string };
        Returns: {
          afecta_presupuesto: boolean;
          bolsa_id: string;
          created_at: string;
          enlace_id: string | null;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          medio_id: string | null;
          meta_id: string | null;
          nota: string | null;
          origen_sobrante: string | null;
          periodo_origen_id: string | null;
          regla_aporte_id: string | null;
          saldo_real: number | null;
          sentido: string;
          tipo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "movimientos_bolsa";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      omitir_gasto_pendiente: {
        Args: { p_gasto_id: string };
        Returns: {
          abono_id: string | null;
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_color: string | null;
          categoria_icono: string | null;
          categoria_id: string;
          categoria_nombre: string;
          created_at: string;
          cuota_id: string | null;
          descripcion: string | null;
          es_ajuste: boolean;
          estado: string;
          fecha: string;
          fecha_programada: string | null;
          id: string;
          lugar_id: string | null;
          medio_id: string | null;
          prestamo_id: string | null;
          regla_id: string | null;
          saldo_real: number | null;
          subcategoria_id: string | null;
          subcategoria_nombre: string | null;
          titulo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "gastos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      pausar_meta: { Args: { p_meta_id: string }; Returns: undefined };
      pausar_regla: {
        Args: { p_regla_id: string };
        Returns: {
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_id: string;
          created_at: string;
          descripcion: string | null;
          dia: number | null;
          eliminada_at: string | null;
          fecha_inicio: string;
          frecuencia: string;
          id: string;
          intervalo: number;
          lugar_id: string | null;
          medio_id: string | null;
          pausada: boolean;
          proxima_fecha: string;
          repeticiones: number | null;
          subcategoria_id: string | null;
          titulo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "reglas_periodicas";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      pendientes_por_confirmar: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bolsa_id: string;
          canal_nombre: string;
          categoria_color: string;
          categoria_icono: string;
          categoria_nombre: string;
          dia: number;
          fecha: string;
          frecuencia: string;
          id: string;
          intervalo: number;
          lugar_nombre: string;
          medio_id: string;
          origen_nombre: string;
          regla_id: string;
          regla_valor: number;
          titulo: string;
          valor: number;
        }[];
      };
      periodo_cerrado: {
        Args: { p_periodo_id: string };
        Returns: {
          cerrado_at: string | null;
          created_at: string;
          fecha_fin: string;
          fecha_inicio: string;
          id: string;
          recerrado_at: string | null;
          resumen: Json | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "periodos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      periodo_en: {
        Args: { p_fecha: string };
        Returns: {
          desde: string;
          hasta: string;
        }[];
      };
      persona_para: {
        Args: { p_id: string; p_nombre: string; p_prefijo: string; p_tipo: string };
        Returns: {
          archivada: boolean;
          categoria_id: string | null;
          created_at: string;
          id: string;
          nombre: string;
          nombre_normalizado: string | null;
          tipo: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "personas";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      ponerse_al_dia: { Args: Record<PropertyKey, never>; Returns: Json };
      posibles_duplicados: {
        Args: { p_entidad: string };
        Returns: {
          a_id: string;
          a_nombre: string;
          b_id: string;
          b_nombre: string;
        }[];
      };
      primera_fecha_serie_desde: {
        Args: {
          p_desde: string;
          p_dia: number;
          p_frecuencia: string;
          p_inicio: string;
          p_intervalo: number;
        };
        Returns: string;
      };
      rango_filtro: {
        Args: { p_hoy?: string; p_opcion: string };
        Returns: {
          desde: string;
          hasta: string;
        }[];
      };
      reanudar_meta: { Args: { p_hoy?: string; p_meta_id: string }; Returns: undefined };
      reanudar_regla: {
        Args: { p_hoy?: string; p_regla_id: string };
        Returns: {
          afecta_presupuesto: boolean;
          bolsa_id: string | null;
          canal_id: string | null;
          categoria_id: string;
          created_at: string;
          descripcion: string | null;
          dia: number | null;
          eliminada_at: string | null;
          fecha_inicio: string;
          frecuencia: string;
          id: string;
          intervalo: number;
          lugar_id: string | null;
          medio_id: string | null;
          pausada: boolean;
          proxima_fecha: string;
          repeticiones: number | null;
          subcategoria_id: string | null;
          titulo: string;
          user_id: string;
          valor: number;
        };
        SetofOptions: {
          from: "*";
          to: "reglas_periodicas";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      recalcular_resumen_en: { Args: { p_fecha: string; p_user_id: string }; Returns: undefined };
      recargar_bolsa: {
        Args: { p_bolsa_id: string; p_fecha?: string; p_nota?: string; p_valor: number };
        Returns: string;
      };
      registrar_abono: {
        Args: {
          p_bolsa_id?: string;
          p_canal_id?: string;
          p_deuda_id: string;
          p_fecha: string;
          p_hoy?: string;
          p_medio_id?: string;
          p_modo: string;
          p_valor: number;
        };
        Returns: string;
      };
      registrar_alertas: { Args: { p_periodo_id: string }; Returns: number };
      registrar_alertas_en: { Args: { p_fecha: string; p_user_id: string }; Returns: number };
      registrar_cobro: {
        Args: {
          p_bolsa_id?: string;
          p_fecha: string;
          p_hoy?: string;
          p_prestamo_id: string;
          p_suma_presupuesto?: boolean;
          p_valor: number;
        };
        Returns: string;
      };
      renombrar_bolsa: { Args: { p_bolsa_id: string; p_nombre: string }; Returns: undefined };
      replanificar_cuotas: {
        Args: { p_deuda_id: string; p_hoy?: string; p_modo: string };
        Returns: number;
      };
      reporte_periodo: { Args: { p_hoy?: string; p_periodo_id: string }; Returns: Json };
      resumen_completo: { Args: { p_periodo_id: string }; Returns: Json };
      resumen_dinero: { Args: { p_periodo_id: string }; Returns: Json };
      retirar_meta: {
        Args: {
          p_bolsa_id: string;
          p_fecha?: string;
          p_meta_id: string;
          p_motivo?: string;
          p_valor: number;
        };
        Returns: string;
      };
      saldos_bolsa_al: {
        Args: { p_fecha: string };
        Returns: {
          bolsa_id: string;
          saldo: number;
        }[];
      };
      sugerir_aporte: {
        Args: {
          p_dia: number;
          p_fecha_final: string;
          p_frecuencia: string;
          p_hoy?: string;
          p_monto: number;
          p_saldo_inicial: number;
        };
        Returns: {
          aporte: number;
          aportes: number;
          ultima_fecha: string;
        }[];
      };
      sugerir_lugares: {
        Args: { p_limite?: number; p_texto: string };
        Returns: {
          id: string;
          nombre: string;
        }[];
      };
      tarea_diaria: { Args: { p_hoy?: string }; Returns: Json };
      tarea_diaria_de: { Args: { p_hoy: string; p_user_id: string }; Returns: Json };
      trasladar: {
        Args: {
          p_destino: string;
          p_fecha?: string;
          p_nota?: string;
          p_origen: string;
          p_valor: number;
        };
        Returns: string;
      };
      unir_formas_pago: { Args: { p_destino: string; p_origen: string }; Returns: undefined };
      unir_lugares: { Args: { p_destino: string; p_origen: string }; Returns: undefined };
      unir_personas: { Args: { p_destino: string; p_origen: string }; Returns: undefined };
      usado_por_dia: {
        Args: { p_periodo_id: string };
        Returns: {
          aportes: number;
          dia: number;
          fecha: string;
          gastos: number;
        }[];
      };
      vista_previa_periodos: {
        Args: { p_dia: number; p_hoy?: string };
        Returns: {
          fecha_fin: string;
          fecha_inicio: string;
          orden: number;
        }[];
      };
      volver_a_cerrar: {
        Args: { p_periodo_id: string };
        Returns: {
          cerrado_at: string | null;
          created_at: string;
          fecha_fin: string;
          fecha_inicio: string;
          id: string;
          recerrado_at: string | null;
          resumen: Json | null;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "periodos";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
