import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@/app/core/services/api.service';

export interface HogarEncuesta {
    id: number;
    hogar_id: number;
    formulario_id: number;
    encuestador_id?: number | null;
    encuestador?: {
        id?: number;
        nombre?: string;
        nombres?: string;
        apellido?: string;
        apellidos?: string;
    } | null;
}

export interface Hogar {
    id?: number;
    departamento_id: number;
    municipio_id: number;
    centro_poblado_id?: number | null;
    nombre_persona?: string;
    cedula?: string;
    manzana?: string | null;
    predio?: string | null;
    telefono?: string | null;
    estrato?: string | null;
    tipo_vivienda?: string | null;
    edad?: number | null;
    sexo?: string | null;
    ocupacion?: string | null;
    salario?: string | null;
    encuestador_nombre?: string | null;
    created_at?: string;
    updated_at?: string;
    departamento?: { id: number; nombre?: string };
    municipio?: { id: number; nombre?: string; departamento_id?: number };
    centro_poblado?: { id: number; nombre?: string; municipio_id?: number };
    encuesta?: HogarEncuesta | null;
}

export interface FiltroHogaresPayload {
    formulario_id: number;
    departamento_id?: number;
    municipio_id?: number;
    centro_poblado_id?: number;
    nombre?: string;
    numerodocumento?: string;
    page?: number;
    per_page?: number;
}

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface PaginatedResponse<T> {
    current_page: number;
    data: T[];
    first_page_url?: string | null;
    from?: number | null;
    last_page: number;
    last_page_url?: string | null;
    links?: PaginationLink[];
    next_page_url?: string | null;
    path?: string;
    per_page: number;
    prev_page_url?: string | null;
    to?: number | null;
    total: number;
}

@Injectable({
    providedIn: 'root'
})
export class HogarService {
    private endpoint = 'hogares';

    constructor(private apiService: ApiService) {}

    getAll(): Observable<Hogar[]> {
        return this.apiService.get<Hogar[]>(this.endpoint);
    }

    filtrar(payload: FiltroHogaresPayload): Observable<PaginatedResponse<Hogar>> {
        const params = new URLSearchParams();
        if (payload.page) {
            params.set('page', String(payload.page));
        }
        if (payload.per_page) {
            params.set('per_page', String(payload.per_page));
        }
        if (payload.numerodocumento?.trim()) {
            params.set('numerodocumento', payload.numerodocumento.trim());
        }
        if (payload.nombre?.trim()) {
            params.set('nombre', payload.nombre.trim());
        }
        const query = params.toString() ? `?${params.toString()}` : '';
        return this.apiService.post<PaginatedResponse<Hogar>>(`${this.endpoint}/filtrar${query}`, payload);
    }

    getById(id: number): Observable<Hogar> {
        return this.apiService.getById<Hogar>(this.endpoint, id);
    }

    create(hogar: Partial<Hogar>): Observable<Hogar> {
        return this.apiService.post<Hogar>(this.endpoint, hogar);
    }

    update(id: number, hogar: Partial<Hogar>): Observable<Hogar> {
        return this.apiService.put<Hogar>(this.endpoint, id, hogar);
    }

    delete(id: number): Observable<void> {
        return this.apiService.delete<void>(this.endpoint, id);
    }
}
