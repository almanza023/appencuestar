import { CommonModule } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ReporteService, ReportePdfResponse } from '@/app/pages/service/reporte.service';
import { DepartamentoSelectComponent } from '@/app/shared/components/departamento-select/departamento-select.component';
import { MunicipioSelectComponent } from '@/app/shared/components/municipio-select/municipio-select.component';
import { CentroPobladoSelectComponent } from '@/app/shared/components/centro-poblado-select/centro-poblado-select.component';

@Component({
    selector: 'app-reporte-observaciones',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ButtonModule,
        ToastModule,
        DepartamentoSelectComponent,
        MunicipioSelectComponent,
        CentroPobladoSelectComponent
    ],
    providers: [MessageService],
    template: `
        <p-toast />

        <div class="card">
            <div class="mb-6">
                <h2 class="text-2xl font-bold text-surface-900 dark:text-surface-0">Reporte de Observaciones</h2>
                <p class="text-surface-500 dark:text-surface-400 mt-1">Selecciona los filtros de ubicación y genera el reporte en PDF.</p>
            </div>

            <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-6">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
                    <div>
                        <label class="block mb-2 font-semibold text-surface-700 dark:text-surface-300">Departamento</label>
                        <app-departamento-select
                            [ngModel]="departamentoId()"
                            (ngModelChange)="onDepartamentoChange($event)"
                        ></app-departamento-select>
                    </div>

                    <div>
                        <label class="block mb-2 font-semibold text-surface-700 dark:text-surface-300">Municipio</label>
                        <app-municipio-select
                            [departamentoId]="departamentoId()"
                            [ngModel]="municipioId()"
                            (ngModelChange)="onMunicipioChange($event)"
                        ></app-municipio-select>
                    </div>

                    <div>
                        <label class="block mb-2 font-semibold text-surface-700 dark:text-surface-300">Centro Poblado</label>
                        <app-centro-poblado-select
                            [municipioId]="municipioId()"
                            [ngModel]="centroPobladoId()"
                            (ngModelChange)="centroPobladoId.set($event)"
                        ></app-centro-poblado-select>
                    </div>
                </div>

                @if (generando()) {
                    <div class="flex items-center gap-3 mb-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-lg text-yellow-800 dark:text-yellow-300 text-sm">
                        <i class="pi pi-spin pi-spinner text-lg"></i>
                        <span>{{ mensajeEspera() }}</span>
                    </div>
                }
                <div class="flex justify-end">
                    <p-button
                        label="Generar PDF"
                        icon="pi pi-file-pdf"
                        severity="danger"
                        [loading]="generando()"
                        [disabled]="generando()"
                        (onClick)="generarPdf()"
                    ></p-button>
                </div>
            </div>
        </div>
    `
})
export class ReporteObservaciones {
    departamentoId = signal<number | null>(null);
    municipioId = signal<number | null>(null);
    centroPobladoId = signal<number | null>(null);
    generando = signal(false);
    intentoActual = signal(0);
    mensajeEspera = computed(() => {
        const i = this.intentoActual();
        if (i === 0) return 'Generando reporte, esto puede tardar hasta 2 minutos…';
        if (i === 1) return `Reintento ${i}/2 — el servidor tardó en responder, intentando de nuevo…`;
        return `Reintento ${i}/2 — esperando respuesta del servidor…`;
    });

    constructor(
        private reporteService: ReporteService,
        private messageService: MessageService
    ) {}

    onDepartamentoChange(val: number | null) {
        this.departamentoId.set(val);
        this.municipioId.set(null);
        this.centroPobladoId.set(null);
    }

    onMunicipioChange(val: number | null) {
        this.municipioId.set(val);
        this.centroPobladoId.set(null);
    }

    generarPdf() {
        this.generando.set(true);
        this.intentoActual.set(0);
        this.reporteService
            .generarReporteObservaciones({
                departamento_id: this.departamentoId(),
                municipio_id: this.municipioId(),
                centro_poblado_id: this.centroPobladoId()
            })
            .subscribe({
                next: (res: ReportePdfResponse) => {
                    const byteString = atob(res.pdf_base64);
                    const bytes = new Uint8Array(byteString.length);
                    for (let i = 0; i < byteString.length; i++) {
                        bytes[i] = byteString.charCodeAt(i);
                    }
                    const blob = new Blob([bytes], { type: res.content_type || 'application/pdf' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = res.file_name || 'reporte-observaciones.pdf';
                    link.click();
                    URL.revokeObjectURL(url);
                    this.generando.set(false);
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Éxito',
                        detail: 'El reporte se generó correctamente.',
                        life: 3000
                    });
                },
                error: (err: any) => {
                    this.generando.set(false);
                    this.intentoActual.set(0);
                    const detail = err?.status === 504
                        ? 'El servidor no respondió a tiempo (504). Intente con un filtro más específico o vuelva a intentarlo más tarde.'
                        : 'No se pudo generar el reporte. Intente nuevamente.';
                    this.messageService.add({ severity: 'error', summary: 'Error', detail, life: 6000 });
                }
            });
    }
}
