import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@/app/core/services/api.service';
import { PaginatedResponse } from '@/app/pages/service/hogar.service';

export interface Encuesta {
    id?: number;
    formulario_id?: number | null;
    hogar_id?: number | null;
    encuestador_id?: number | null;
    encuestador_nombre?: string | null;
    created_at?: string | null;
    estado_id?: number | null;
    updated_at?: string | null;
    hogar?: {
        id?: number;
        cedula?: string;
        nombre_persona?: string;
        estrato?: string | null;
        departamento_id?: number | null;
        municipio_id?: number | null;
        centro_poblado_id?: number | null;
        departamento?: { id?: number; nombre?: string } | null;
        municipio?: { id?: number; nombre?: string; departamento_id?: number | null } | null;
        centro_poblado?: { id?: number; nombre?: string; municipio_id?: number | null } | null;
    } | null;
    estado?: { id?: number; nombre?: string } | null;
    encuestador?: { id?: number; nombres?: string; nombre?: string; apellidos?: string; apellido?: string } | null;
    usuario?: { id?: number; nombres?: string; nombre?: string; apellidos?: string; apellido?: string } | null;
}

export interface CreateEncuestaPayload {
    formulario_id?: number | null;
    hogar_id?: number | null;
    encuestador_id?: number | null;
    estado_id?: number | null;
}

export interface FiltroEncuestasPayload {
    departamento_id?: number;
    municipio_id?: number;
    centro_poblado_id?: number;
    fecha_inicio?: string;
    fecha_fin?: string;
    formulario_id: number;
    page?: number;
    per_page?: number;
}

export interface EncuestaPdfResponse {
    encuesta_id: number;
    file_name: string;
    content_type: string;
    pdf_base64: string;
}

@Injectable({
    providedIn: 'root'
})
export class EncuestaService {
    private endpoint = 'encuestas';

    constructor(private apiService: ApiService) {}

    getEncuestas(): Observable<Encuesta[]> {
        return this.apiService.get<Encuesta[]>(this.endpoint);
    }

    filtrar(payload: FiltroEncuestasPayload): Observable<PaginatedResponse<Encuesta>> {
        const params = new URLSearchParams();
        if (payload.page) {
            params.set('page', String(payload.page));
        }
        if (payload.per_page) {
            params.set('per_page', String(payload.per_page));
        }
        const query = params.toString() ? `?${params.toString()}` : '';
        return this.apiService.post<PaginatedResponse<Encuesta>>(`${this.endpoint}/filtrar${query}`, payload);
    }

    getEncuestaById(id: number): Observable<Encuesta> {
        return this.apiService.getById<Encuesta>(this.endpoint, id);
    }

    createEncuesta(payload: CreateEncuestaPayload): Observable<Encuesta> {
        return this.apiService.post<Encuesta>(this.endpoint, payload as object);
    }

    updateEncuesta(id: number, payload: Partial<CreateEncuestaPayload>): Observable<Encuesta> {
        return this.apiService.put<Encuesta>(this.endpoint, id, payload as object);
    }

    deleteEncuesta(id: number): Observable<void> {
        return this.apiService.delete<void>(this.endpoint, id);
    }

    getPdf(id: number): Observable<EncuestaPdfResponse> {
        return this.apiService.get<EncuestaPdfResponse>(`${this.endpoint}/${id}/pdf`);
    }

    getReporte(id: number): Observable<EncuestaPdfResponse> {
        return this.apiService.get<EncuestaPdfResponse>(`${this.endpoint}/${id}/reporte`);
    }
}
