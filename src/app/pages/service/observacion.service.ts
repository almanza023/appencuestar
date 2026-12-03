import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@/app/core/services/api.service';
import { PaginatedResponse } from '@/app/pages/service/hogar.service';

export interface Observacion {
    id?: number;
    formulario_id?: number | null;
    encuesta_id?: number | null;
    encuestador_id: number;
    departamento_id?: number | null;
    municipio_id?: number | null;
    centro_poblado_id?: number | null;
    manzana?: string | null;
    predio?: string | null;
    descripcion: string;
    estado_id: number;
    encuestador_nombre?: string | null;
    created_at?: string;
    updated_at?: string;
    encuestador?: { id?: number; nombres?: string; nombre?: string; apellidos?: string; apellido?: string } | null;
    departamento?: { id: number; nombre: string } | null;
    municipio?: { id: number; nombre: string } | null;
    centro_poblado?: { id: number; nombre: string } | null;
    estado?: { id: number; nombre: string } | null;
}

export interface FiltroObservacionesPayload {
    formulario_id: number;
    departamento_id?: number;
    municipio_id?: number;
    centro_poblado_id?: number;
    page?: number;
    per_page?: number;
}

@Injectable({
    providedIn: 'root'
})
export class ObservacionService {
    private endpoint = 'observaciones';

    constructor(private apiService: ApiService) {}

    getAll(): Observable<Observacion[]> {
        return this.apiService.get<Observacion[]>(this.endpoint);
    }

    getByFormulario(formularioId: number): Observable<PaginatedResponse<Observacion>> {
        return this.filtrar({ formulario_id: formularioId });
    }

    filtrar(payload: FiltroObservacionesPayload): Observable<PaginatedResponse<Observacion>> {
        const params = new URLSearchParams();
        if (payload.page) {
            params.set('page', String(payload.page));
        }
        if (payload.per_page) {
            params.set('per_page', String(payload.per_page));
        }
        const query = params.toString() ? `?${params.toString()}` : '';
        return this.apiService.post<PaginatedResponse<Observacion>>(`${this.endpoint}/filtrar${query}`, payload);
    }

    getById(id: number): Observable<Observacion> {
        return this.apiService.getById<Observacion>(this.endpoint, id);
    }

    create(observacion: Partial<Observacion>): Observable<Observacion> {
        return this.apiService.post<Observacion>(this.endpoint, observacion);
    }

    update(id: number, observacion: Partial<Observacion>): Observable<Observacion> {
        return this.apiService.put<Observacion>(this.endpoint, id, observacion);
    }

    delete(id: number): Observable<void> {
        return this.apiService.delete<void>(this.endpoint, id);
    }

    sincronizar(payload: object): Observable<unknown> {
        return this.apiService.post<unknown>('sincronizado/subidadatosobservaciones', payload);
    }

    getReporte(id: number): Observable<{ observacion_id: number; file_name: string; content_type: string; pdf_base64: string }> {
        return this.apiService.get<{ observacion_id: number; file_name: string; content_type: string; pdf_base64: string }>(`${this.endpoint}/${id}/reporte`);
    }
}
