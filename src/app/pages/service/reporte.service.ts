import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@/app/core/services/api.service';

export type TotalesPorGrupo = {
    totales: Record<string, number>;
    por_grupo: Record<string, Record<string, number>>;
};

export type EstadisticasResponse = {
    municipio_id?: number;
    nombre: string;
    departamento: string;
    total_hogares: number;
    total_cps: number;
    grupos: string[];
    estadisticas: {
        tipo_vivienda: TotalesPorGrupo;
        tenencia: TotalesPorGrupo;
        predios: Record<string, number>;
        estratificacion: { distribucion: Record<string, number>; total: number };
        fuerza_laboral: Record<string, number>;
        actividades: Record<string, Record<string, number>>;
        material: TotalesPorGrupo;
        gastos_combustible: Record<string, number>;
        energia: TotalesPorGrupo;
    };
};

// ── Tipos para el endpoint /consultoria ─────────────────────────────────────

export interface ConsultoriaDemografia {
    sexo: Record<string, number>;
    sexo_por_grupo: Record<string, Record<string, number>>;
    edad_rangos: Record<string, number>;
    edad_promedio: number;
    sexo_x_ocupacion: Record<string, Record<string, number>>;
}

export interface ConsultoriaIngresoEstrato {
    promedio: number;
    total_hogares: number;
}

export interface ConsultoriaIngresos {
    promedio_general: number;
    mediana_general: number;
    smmlv_referencia: number;
    rangos: Record<string, number>;
    por_estrato: Record<string, ConsultoriaIngresoEstrato>;
    por_tipo_vivienda: Record<string, ConsultoriaIngresoEstrato>;
    por_grupo: Record<string, ConsultoriaIngresoEstrato>;
}

export interface ConsultoriaManzanaPredio {
    total_manzanas: number;
    densidad_promedio: number;
    predios_por_manzana: Record<string, number>;
    por_grupo: Record<string, Record<string, number>>;
}

export interface ConsultoriaResponse {
    municipio_id?: number;
    centro_poblado_id?: number;
    nombre: string;
    departamento: string;
    total_hogares: number;
    grupos: string[];
    secciones: {
        demografia: ConsultoriaDemografia;
        ingresos: ConsultoriaIngresos;
        manzana_predio: ConsultoriaManzanaPredio;
    };
}

// ────────────────────────────────────────────────────────────────────────────

export interface ReporteEncuestasPayload {
    departamento_id?: number | null;
    municipio_id?: number | null;
    centro_poblado_id?: number | null;
}

export interface ReportePdfResponse {
    file_name: string;
    content_type: string;
    pdf_base64: string;
}

@Injectable({
    providedIn: 'root'
})
export class ReporteService {
    constructor(private apiService: ApiService) {}

    generarReporteEncuestas(payload: ReporteEncuestasPayload): Observable<ReportePdfResponse> {
        return this.apiService.postReport<ReportePdfResponse>('reportes/encuestas', payload as object);
    }

    generarReporteObservaciones(payload: ReporteEncuestasPayload): Observable<ReportePdfResponse> {
        return this.apiService.postReport<ReportePdfResponse>('reportes/observaciones', payload as object);
    }

    getEstadisticasCentroPoblado(centroPobladoId: number): Observable<ReportePdfResponse> {
        return this.apiService.getById<ReportePdfResponse>('reportes/centro-poblado', centroPobladoId);
    }

    getEstadisticasMunicipio(municipioId: number): Observable<ReportePdfResponse> {
        return this.apiService.getById<ReportePdfResponse>('reportes/municipio', municipioId);
    }

    getEstadisticasCentroPobladoDatos(centroPobladoId: number): Observable<EstadisticasResponse> {
        return this.apiService.get<EstadisticasResponse>(`reportes/centro-poblado/${centroPobladoId}/estadisticas`);
    }

    getEstadisticasMunicipioDatos(municipioId: number): Observable<EstadisticasResponse> {
        return this.apiService.get<EstadisticasResponse>(`reportes/municipio/${municipioId}/estadisticas`);
    }

    getConsultoriaCentroPoblado(centroPobladoId: number): Observable<ConsultoriaResponse> {
        return this.apiService.get<ConsultoriaResponse>(`reportes/centro-poblado/${centroPobladoId}/consultoria`);
    }

    getConsultoriaMunicipio(municipioId: number): Observable<ConsultoriaResponse> {
        return this.apiService.get<ConsultoriaResponse>(`reportes/municipio/${municipioId}/consultoria`);
    }
}
