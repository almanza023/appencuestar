import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ReporteService, ReportePdfResponse, EstadisticasResponse } from '@/app/pages/service/reporte.service';
import { DepartamentoSelectComponent } from '@/app/shared/components/departamento-select/departamento-select.component';
import { MunicipioSelectComponent } from '@/app/shared/components/municipio-select/municipio-select.component';
import { CentroPobladoSelectComponent } from '@/app/shared/components/centro-poblado-select/centro-poblado-select.component';
import { CentroPoblado, CentroPobladoService } from '@/app/pages/service/centro-poblado.service';

@Component({
    selector: 'app-reporte-estadisticas',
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

        <!-- FILTROS -->
        <div class="card mb-6">
            <div class="mb-5">
                <h2 class="text-2xl font-bold text-surface-900 dark:text-surface-0">Estadísticas por Ubicación</h2>
                <p class="text-surface-500 dark:text-surface-400 mt-1">Selecciona departamento y municipio (obligatorios). El centro poblado aplica un filtro más específico.</p>
            </div>
            <div class="bg-surface-50 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-6">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
                    <div>
                        <label class="block mb-2 font-semibold text-surface-700 dark:text-surface-300">Departamento <span class="text-red-500">*</span></label>
                        <app-departamento-select [ngModel]="departamentoId()" (ngModelChange)="onDepartamentoChange($event)"></app-departamento-select>
                    </div>
                    <div>
                        <label class="block mb-2 font-semibold text-surface-700 dark:text-surface-300">Municipio <span class="text-red-500">*</span></label>
                        <app-municipio-select [departamentoId]="departamentoId()" [ngModel]="municipioId()" (ngModelChange)="onMunicipioChange($event)"></app-municipio-select>
                    </div>
                    <div>
                        <label class="block mb-2 font-semibold text-surface-700 dark:text-surface-300">Centro Poblado</label>
                        <app-centro-poblado-select [municipioId]="municipioId()" [ngModel]="centroPobladoId()" (ngModelChange)="centroPobladoId.set($event)"></app-centro-poblado-select>
                    </div>
                </div>
                <div class="flex justify-end gap-3">
                    <p-button label="Consultar" icon="pi pi-search" severity="info" [loading]="consultando()" [disabled]="!municipioId()" (onClick)="consultar()"></p-button>
                    <p-button label="Generar PDF" icon="pi pi-file-pdf" severity="danger" [loading]="generando()" [disabled]="!municipioId()" (onClick)="generarPdf()"></p-button>
                </div>
            </div>
        </div>

        <!-- CARGANDO -->
        @if (consultando()) {
            <div class="flex justify-center items-center py-20 gap-4">
                <i class="pi pi-spin pi-spinner text-4xl text-primary-500"></i>
                <span class="text-lg text-surface-500">Cargando estadísticas...</span>
            </div>
        }

        <!-- DASHBOARD -->
        @if (estadisticas(); as data) {

            <!-- Encabezado -->>
            <div class="bg-primary-600 dark:bg-primary-700 text-white rounded-xl p-6 mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h3 class="text-2xl font-bold">{{ data.nombre }}</h3>
                    <p class="text-primary-100 mt-1">{{ data.departamento }}</p>
                </div>
                <div class="flex gap-6 text-center">
                    <div><div class="text-3xl font-bold">{{ data.total_hogares }}</div><div class="text-primary-100 text-sm mt-1">Total Hogares</div></div>
                    <div class="w-px bg-primary-400"></div>
                    <div><div class="text-3xl font-bold">{{ data.total_cps }}</div><div class="text-primary-100 text-sm mt-1">Centros Poblados</div></div>
                    <div class="w-px bg-primary-400"></div>
                    <div><div class="text-3xl font-bold">{{ data.grupos.length }}</div><div class="text-primary-100 text-sm mt-1">Grupos</div></div>
                </div>
            </div>

            <!-- Grupos -->
            @if (data.grupos.length) {
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4 mb-6">
                    <h4 class="text-sm font-semibold text-surface-500 uppercase tracking-wide mb-3">
                        Grupos
                        @if (!centroPobladoId()) {
                            <span class="ml-2 text-xs font-normal text-surface-400 normal-case">(clic para ver detalle del centro poblado)</span>
                        }
                    </h4>
                    <div class="flex flex-wrap gap-2">
                        @for (g of data.grupos; track g) {
                            @if (!centroPobladoId()) {
                                <span class="px-3 py-1 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-full text-sm font-medium cursor-pointer hover:bg-primary-200 dark:hover:bg-primary-800/50 transition-colors select-none" (click)="navegarACentroPoblado(g)" [title]="'Ver detalle de ' + g">{{ g }} <i class="pi pi-arrow-right text-xs ml-0.5"></i></span>
                            } @else {
                                <span class="px-3 py-1 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-full text-sm font-medium">{{ g }}</span>
                            }
                        }
                    </div>
                </div>
            }

            <!-- RESUMEN CONSOLIDADO -->
            <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-6">
                <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2">
                    <i class="pi pi-list-check text-primary-500"></i> Resumen Consolidado
                </h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

                    <!-- Predios -->
                    <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4">
                        <h5 class="font-semibold text-sm text-surface-600 dark:text-surface-300 mb-3 flex items-center gap-1"><i class="pi pi-building text-orange-500 text-xs"></i> Predios</h5>
                        @for (key of keys(data.estadisticas.predios); track key) {
                            <div class="flex justify-between text-sm py-1 border-b border-surface-200 dark:border-surface-700 last:border-0">
                                <span class="text-surface-500">{{ key }}</span>
                                <span class="font-bold">{{ data.estadisticas.predios[key] }}</span>
                            </div>
                        }
                    </div>

                    <!-- Tipo de Vivienda -->
                    <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4">
                        <h5 class="font-semibold text-sm text-surface-600 dark:text-surface-300 mb-3 flex items-center gap-1"><i class="pi pi-home text-green-500 text-xs"></i> Tipo Vivienda</h5>
                        @for (key of keys(data.estadisticas.tipo_vivienda.totales); track key) {
                            <div class="flex justify-between text-sm py-1 border-b border-surface-200 dark:border-surface-700 last:border-0">
                                <span class="text-surface-500">{{ key }}</span>
                                <span class="font-bold">{{ data.estadisticas.tipo_vivienda.totales[key] }}</span>
                            </div>
                        }
                    </div>

                    <!-- Tenencia -->
                    <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4">
                        <h5 class="font-semibold text-sm text-surface-600 dark:text-surface-300 mb-3 flex items-center gap-1"><i class="pi pi-key text-indigo-500 text-xs"></i> Tenencia</h5>
                        @for (key of keys(data.estadisticas.tenencia.totales); track key) {
                            <div class="flex justify-between text-sm py-1 border-b border-surface-200 dark:border-surface-700 last:border-0">
                                <span class="text-surface-500">{{ key }}</span>
                                <span class="font-bold">{{ data.estadisticas.tenencia.totales[key] }}</span>
                            </div>
                        }
                    </div>

                    <!-- Estratificacion -->
                    <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4">
                        <h5 class="font-semibold text-sm text-surface-600 dark:text-surface-300 mb-3 flex items-center gap-1"><i class="pi pi-chart-bar text-purple-500 text-xs"></i> Estratificación</h5>
                        @for (key of keys(data.estadisticas.estratificacion.distribucion); track key) {
                            <div class="flex justify-between text-sm py-1 border-b border-surface-200 dark:border-surface-700 last:border-0">
                                <span class="text-surface-500">{{ key }}</span>
                                <span class="font-bold">{{ data.estadisticas.estratificacion.distribucion[key] }}</span>
                            </div>
                        }
                        <div class="flex justify-between text-sm py-1 font-semibold text-primary-600 dark:text-primary-400 mt-1">
                            <span>Total</span><span>{{ data.estadisticas.estratificacion.total }}</span>
                        </div>
                    </div>

                    <!-- Fuerza Laboral -->
                    <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4">
                        <h5 class="font-semibold text-sm text-surface-600 dark:text-surface-300 mb-3 flex items-center gap-1"><i class="pi pi-users text-blue-500 text-xs"></i> Fuerza Laboral</h5>
                        @for (key of keys(data.estadisticas.fuerza_laboral); track key) {
                            <div class="flex justify-between text-sm py-1 border-b border-surface-200 dark:border-surface-700 last:border-0">
                                <span class="text-surface-500">{{ key }}</span>
                                <span class="font-bold">{{ data.estadisticas.fuerza_laboral[key] }}</span>
                            </div>
                        }
                    </div>

                    <!-- Material -->
                    <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4">
                        <h5 class="font-semibold text-sm text-surface-600 dark:text-surface-300 mb-3 flex items-center gap-1"><i class="pi pi-box text-cyan-500 text-xs"></i> Material</h5>
                        @for (key of keys(data.estadisticas.material.totales); track key) {
                            <div class="flex justify-between text-sm py-1 border-b border-surface-200 dark:border-surface-700 last:border-0">
                                <span class="text-surface-500">{{ key }}</span>
                                <span class="font-bold">{{ data.estadisticas.material.totales[key] }}</span>
                            </div>
                        }
                    </div>

                    <!-- Energia -->
                    <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4">
                        <h5 class="font-semibold text-sm text-surface-600 dark:text-surface-300 mb-3 flex items-center gap-1"><i class="pi pi-sun text-yellow-400 text-xs"></i> Energía</h5>
                        @for (key of keys(data.estadisticas.energia.totales); track key) {
                            <div class="flex justify-between text-sm py-1 border-b border-surface-200 dark:border-surface-700 last:border-0">
                                <span class="text-surface-500">{{ key }}</span>
                                <span class="font-bold">{{ data.estadisticas.energia.totales[key] }}</span>
                            </div>
                        }
                    </div>

                    <!-- Gastos Combustible -->
                    <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4">
                        <h5 class="font-semibold text-sm text-surface-600 dark:text-surface-300 mb-3 flex items-center gap-1"><i class="pi pi-bolt text-yellow-500 text-xs"></i> Combustible</h5>
                        @for (key of keys(data.estadisticas.gastos_combustible); track key) {
                            <div class="flex justify-between text-sm py-1 border-b border-surface-200 dark:border-surface-700 last:border-0">
                                <span class="text-surface-500">{{ key }}</span>
                                <span class="font-bold">{{ formatCurrency(data.estadisticas.gastos_combustible[key]) }}</span>
                            </div>
                        }
                    </div>

                </div>
            </div>

            <!-- Grilla: Predios, Estratificacion, Fuerza Laboral, Gastos -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

                <!-- Predios -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2">
                        <i class="pi pi-building text-orange-500"></i> Predios
                    </h4>
                    <div class="grid grid-cols-2 gap-3">
                        @for (key of keys(data.estadisticas.predios); track key) {
                            <div class="bg-surface-50 dark:bg-surface-800 rounded-lg p-4 text-center">
                                <div class="text-2xl font-bold text-surface-900 dark:text-surface-0">{{ data.estadisticas.predios[key] }}</div>
                                <div class="text-sm text-surface-500 mt-1">{{ key }}</div>
                            </div>
                        }
                    </div>
                </div>

                <!-- Estratificacion -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2">
                        <i class="pi pi-chart-bar text-purple-500"></i> Estratificación
                        <span class="ml-auto text-sm font-normal text-surface-500">Total: {{ data.estadisticas.estratificacion.total }}</span>
                    </h4>
                    <div class="overflow-x-auto">
                        <table class="w-full text-sm">
                            <thead><tr class="bg-surface-100 dark:bg-surface-800">
                                <th class="px-4 py-2.5 text-left font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Estrato</th>
                                <th class="px-4 py-2.5 text-right font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Cantidad</th>
                            </tr></thead>
                            <tbody>
                                @for (key of keys(data.estadisticas.estratificacion.distribucion); track key) {
                                    <tr class="border-b border-surface-100 dark:border-surface-700 hover:bg-surface-50 dark:hover:bg-surface-800">
                                        <td class="px-4 py-2.5">{{ key }}</td>
                                        <td class="px-4 py-2.5 text-right font-medium">{{ data.estadisticas.estratificacion.distribucion[key] }}</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Fuerza Laboral -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2">
                        <i class="pi pi-users text-blue-500"></i> Fuerza Laboral
                    </h4>
                    <div class="overflow-x-auto">
                        <table class="w-full text-sm">
                            <thead><tr class="bg-surface-100 dark:bg-surface-800">
                                <th class="px-4 py-2.5 text-left font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Categoría</th>
                                <th class="px-4 py-2.5 text-right font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Cantidad</th>
                            </tr></thead>
                            <tbody>
                                @for (key of keys(data.estadisticas.fuerza_laboral); track key) {
                                    <tr class="border-b border-surface-100 dark:border-surface-700 hover:bg-surface-50 dark:hover:bg-surface-800">
                                        <td class="px-4 py-2.5">{{ key }}</td>
                                        <td class="px-4 py-2.5 text-right font-medium">{{ data.estadisticas.fuerza_laboral[key] }}</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Gastos Combustible -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2">
                        <i class="pi pi-bolt text-yellow-500"></i> Gastos por Combustible
                    </h4>
                    <div class="overflow-x-auto">
                        <table class="w-full text-sm">
                            <thead><tr class="bg-surface-100 dark:bg-surface-800">
                                <th class="px-4 py-2.5 text-left font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Fuente</th>
                                <th class="px-4 py-2.5 text-right font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Monto</th>
                            </tr></thead>
                            <tbody>
                                @for (key of keys(data.estadisticas.gastos_combustible); track key) {
                                    <tr class="border-b border-surface-100 dark:border-surface-700 hover:bg-surface-50 dark:hover:bg-surface-800">
                                        <td class="px-4 py-2.5">{{ key }}</td>
                                        <td class="px-4 py-2.5 text-right font-medium">{{ formatCurrency(data.estadisticas.gastos_combustible[key]) }}</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Tipo de Vivienda -->
            <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-6">
                <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2"><i class="pi pi-home text-green-500"></i> Tipo de Vivienda</h4>
                <div class="overflow-x-auto">
                    <table class="w-full text-sm">
                        <thead><tr class="bg-surface-100 dark:bg-surface-800">
                            <th class="px-4 py-2.5 text-left font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Grupo</th>
                            @for (col of keys(data.estadisticas.tipo_vivienda.totales); track col) {
                                <th class="px-4 py-2.5 text-right font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">{{ col }}</th>
                            }
                        </tr></thead>
                        <tbody>
                            @for (grupo of keys(data.estadisticas.tipo_vivienda.por_grupo); track grupo) {
                                <tr class="border-b border-surface-100 dark:border-surface-700 hover:bg-surface-50 dark:hover:bg-surface-800">
                                    <td class="px-4 py-2.5 font-medium">{{ grupo }}</td>
                                    @for (col of keys(data.estadisticas.tipo_vivienda.totales); track col) {
                                        <td class="px-4 py-2.5 text-right">{{ data.estadisticas.tipo_vivienda.por_grupo[grupo]?.[col] ?? 0 }}</td>
                                    }
                                </tr>
                            }
                            <tr class="bg-primary-50 dark:bg-primary-900/20 font-bold border-t-2 border-primary-200 dark:border-primary-700">
                                <td class="px-4 py-2.5">Total</td>
                                @for (col of keys(data.estadisticas.tipo_vivienda.totales); track col) {
                                    <td class="px-4 py-2.5 text-right">{{ data.estadisticas.tipo_vivienda.totales[col] }}</td>
                                }
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Tenencia -->
            <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-6">
                <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2"><i class="pi pi-key text-indigo-500"></i> Tenencia</h4>
                <div class="overflow-x-auto">
                    <table class="w-full text-sm">
                        <thead><tr class="bg-surface-100 dark:bg-surface-800">
                            <th class="px-4 py-2.5 text-left font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Grupo</th>
                            @for (col of keys(data.estadisticas.tenencia.totales); track col) {
                                <th class="px-4 py-2.5 text-right font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">{{ col }}</th>
                            }
                        </tr></thead>
                        <tbody>
                            @for (grupo of keys(data.estadisticas.tenencia.por_grupo); track grupo) {
                                <tr class="border-b border-surface-100 dark:border-surface-700 hover:bg-surface-50 dark:hover:bg-surface-800">
                                    <td class="px-4 py-2.5 font-medium">{{ grupo }}</td>
                                    @for (col of keys(data.estadisticas.tenencia.totales); track col) {
                                        <td class="px-4 py-2.5 text-right">{{ data.estadisticas.tenencia.por_grupo[grupo]?.[col] ?? 0 }}</td>
                                    }
                                </tr>
                            }
                            <tr class="bg-primary-50 dark:bg-primary-900/20 font-bold border-t-2 border-primary-200 dark:border-primary-700">
                                <td class="px-4 py-2.5">Total</td>
                                @for (col of keys(data.estadisticas.tenencia.totales); track col) {
                                    <td class="px-4 py-2.5 text-right">{{ data.estadisticas.tenencia.totales[col] }}</td>
                                }
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Material -->
            <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-6">
                <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2"><i class="pi pi-box text-cyan-500"></i> Material de Construcción</h4>
                <div class="overflow-x-auto">
                    <table class="w-full text-sm">
                        <thead><tr class="bg-surface-100 dark:bg-surface-800">
                            <th class="px-4 py-2.5 text-left font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Grupo</th>
                            @for (col of keys(data.estadisticas.material.totales); track col) {
                                <th class="px-4 py-2.5 text-right font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">{{ col }}</th>
                            }
                        </tr></thead>
                        <tbody>
                            @for (grupo of keys(data.estadisticas.material.por_grupo); track grupo) {
                                <tr class="border-b border-surface-100 dark:border-surface-700 hover:bg-surface-50 dark:hover:bg-surface-800">
                                    <td class="px-4 py-2.5 font-medium">{{ grupo }}</td>
                                    @for (col of keys(data.estadisticas.material.totales); track col) {
                                        <td class="px-4 py-2.5 text-right">{{ data.estadisticas.material.por_grupo[grupo]?.[col] ?? 0 }}</td>
                                    }
                                </tr>
                            }
                            <tr class="bg-primary-50 dark:bg-primary-900/20 font-bold border-t-2 border-primary-200 dark:border-primary-700">
                                <td class="px-4 py-2.5">Total</td>
                                @for (col of keys(data.estadisticas.material.totales); track col) {
                                    <td class="px-4 py-2.5 text-right">{{ data.estadisticas.material.totales[col] }}</td>
                                }
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Energía -->
            <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-6">
                <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2"><i class="pi pi-sun text-yellow-400"></i> Energía</h4>
                <div class="overflow-x-auto">
                    <table class="w-full text-sm">
                        <thead><tr class="bg-surface-100 dark:bg-surface-800">
                            <th class="px-4 py-2.5 text-left font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Grupo</th>
                            @for (col of keys(data.estadisticas.energia.totales); track col) {
                                <th class="px-4 py-2.5 text-right font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">{{ col }}</th>
                            }
                        </tr></thead>
                        <tbody>
                            @for (grupo of keys(data.estadisticas.energia.por_grupo); track grupo) {
                                <tr class="border-b border-surface-100 dark:border-surface-700 hover:bg-surface-50 dark:hover:bg-surface-800">
                                    <td class="px-4 py-2.5 font-medium">{{ grupo }}</td>
                                    @for (col of keys(data.estadisticas.energia.totales); track col) {
                                        <td class="px-4 py-2.5 text-right">{{ data.estadisticas.energia.por_grupo[grupo]?.[col] ?? 0 }}</td>
                                    }
                                </tr>
                            }
                            <tr class="bg-primary-50 dark:bg-primary-900/20 font-bold border-t-2 border-primary-200 dark:border-primary-700">
                                <td class="px-4 py-2.5">Total</td>
                                @for (col of keys(data.estadisticas.energia.totales); track col) {
                                    <td class="px-4 py-2.5 text-right">{{ data.estadisticas.energia.totales[col] }}</td>
                                }
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Actividades por Grupo -->
            <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-6">
                <h4 class="text-base font-bold text-surface-800 dark:text-surface-100 mb-4 flex items-center gap-2"><i class="pi pi-briefcase text-rose-500"></i> Actividades por Grupo</h4>
                <div class="overflow-x-auto">
                    <table class="w-full text-sm">
                        <thead><tr class="bg-surface-100 dark:bg-surface-800">
                            <th class="px-4 py-2.5 text-left font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">Grupo</th>
                            @for (col of actividadesColumnas(data.estadisticas.actividades); track col) {
                                <th class="px-4 py-2.5 text-right font-semibold text-surface-600 dark:text-surface-300 border-b border-surface-200 dark:border-surface-700">{{ col }}</th>
                            }
                        </tr></thead>
                        <tbody>
                            @for (grupo of keys(data.estadisticas.actividades); track grupo) {
                                <tr class="border-b border-surface-100 dark:border-surface-700 hover:bg-surface-50 dark:hover:bg-surface-800">
                                    <td class="px-4 py-2.5 font-medium">{{ grupo }}</td>
                                    @for (col of actividadesColumnas(data.estadisticas.actividades); track col) {
                                        <td class="px-4 py-2.5 text-right">{{ data.estadisticas.actividades[grupo]?.[col] ?? 0 }}</td>
                                    }
                                </tr>
                            }
                        </tbody>
                    </table>
                </div>
            </div>

        }
    `
})
export class ReporteEstadisticas {
    departamentoId = signal<number | null>(null);
    municipioId = signal<number | null>(null);
    centroPobladoId = signal<number | null>(null);
    generando = signal(false);
    consultando = signal(false);
    estadisticas = signal<EstadisticasResponse | null>(null);
    centrosPobladosMap = signal<Map<string, number>>(new Map());

    constructor(
        private reporteService: ReporteService,
        private messageService: MessageService,
        private centroPobladoService: CentroPobladoService
    ) {}

    onDepartamentoChange(val: number | null) {
        this.departamentoId.set(val);
        this.municipioId.set(null);
        this.centroPobladoId.set(null);
        this.estadisticas.set(null);
    }

    onMunicipioChange(val: number | null) {
        this.municipioId.set(val);
        this.centroPobladoId.set(null);
        this.estadisticas.set(null);
    }

    keys(obj: Record<string, any> | undefined | null): string[] {
        return obj ? Object.keys(obj) : [];
    }

    actividadesColumnas(actividades: Record<string, Record<string, number>> | undefined): string[] {
        if (!actividades) return [];
        const all = new Set<string>();
        Object.values(actividades).forEach(g => Object.keys(g).forEach(k => all.add(k)));
        return [...all];
    }

    formatCurrency(val: number): string {
        return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(val);
    }

    consultar() {
        const municipioId = this.municipioId();
        if (!municipioId) {
            this.messageService.add({ severity: 'warn', summary: 'Requerido', detail: 'Debe seleccionar al menos un municipio.', life: 3500 });
            return;
        }
        const centroPobladoId = this.centroPobladoId();
        const request$ = centroPobladoId
            ? this.reporteService.getEstadisticasCentroPobladoDatos(centroPobladoId)
            : this.reporteService.getEstadisticasMunicipioDatos(municipioId);

        this.consultando.set(true);
        this.estadisticas.set(null);
        request$.subscribe({
            next: (res) => {
                this.estadisticas.set(res);
                this.consultando.set(false);
                if (!centroPobladoId && municipioId) {
                    this.cargarLookupCentrosPoblados(municipioId);
                }
            },
            error: () => {
                this.consultando.set(false);
                this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudieron cargar las estadísticas.', life: 4500 });
            }
        });
    }

    cargarLookupCentrosPoblados(municipioId: number) {
        this.centroPobladoService.getAll().subscribe({
            next: (data: CentroPoblado[]) => {
                const map = new Map<string, number>();
                data.filter(cp => cp.municipio_id == municipioId).forEach(cp => {
                    if (cp.id && cp.nombre) map.set(cp.nombre.trim().toUpperCase(), cp.id);
                });
                this.centrosPobladosMap.set(map);
            }
        });
    }

    navegarACentroPoblado(nombre: string) {
        const id = this.centrosPobladosMap().get(nombre.trim().toUpperCase());
        if (id) {
            this.centroPobladoId.set(id);
            this.consultar();
        } else {
            this.messageService.add({ severity: 'warn', summary: 'No encontrado', detail: `No se encontró el centro poblado "${nombre}".`, life: 3500 });
        }
    }

    generarPdf() {
        const municipioId = this.municipioId();
        if (!municipioId) {
            this.messageService.add({ severity: 'warn', summary: 'Requerido', detail: 'Debe seleccionar al menos un municipio.', life: 3500 });
            return;
        }
        const centroPobladoId = this.centroPobladoId();
        const request$ = centroPobladoId
            ? this.reporteService.getEstadisticasCentroPoblado(centroPobladoId)
            : this.reporteService.getEstadisticasMunicipio(municipioId);
        const fileName = centroPobladoId ? 'estadisticas-centro-poblado.pdf' : 'estadisticas-municipio.pdf';

        this.generando.set(true);
        request$.subscribe({
            next: (res: ReportePdfResponse) => {
                const byteString = atob(res.pdf_base64);
                const bytes = new Uint8Array(byteString.length);
                for (let i = 0; i < byteString.length; i++) bytes[i] = byteString.charCodeAt(i);
                const blob = new Blob([bytes], { type: res.content_type || 'application/pdf' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = res.file_name || fileName;
                link.click();
                URL.revokeObjectURL(url);
                this.generando.set(false);
                this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'El reporte se generó correctamente.', life: 3000 });
            },
            error: () => {
                this.generando.set(false);
                this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudo generar el reporte. Intente nuevamente.', life: 4500 });
            }
        });
    }
}
