import { CommonModule } from '@angular/common';
import { jsPDF } from 'jspdf';
import { Component, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { ChartModule } from 'primeng/chart';
import { MessageService } from 'primeng/api';
import { forkJoin } from 'rxjs';
import { ReporteService, ReportePdfResponse, EstadisticasResponse, ConsultoriaResponse } from '@/app/pages/service/reporte.service';
import { DepartamentoSelectComponent } from '@/app/shared/components/departamento-select/departamento-select.component';
import { MunicipioSelectComponent } from '@/app/shared/components/municipio-select/municipio-select.component';
import { CentroPobladoSelectComponent } from '@/app/shared/components/centro-poblado-select/centro-poblado-select.component';
import { CentroPoblado, CentroPobladoService } from '@/app/pages/service/centro-poblado.service';

interface LegendItem { label: string; value: string; pct: string; color: string; }
type ChartType = 'pie' | 'doughnut' | 'bar';
type StackedMode = 'stacked' | 'grouped';

@Component({
    selector: 'app-reporte-dashboard',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ButtonModule,
        ToastModule,
        ChartModule,
        DepartamentoSelectComponent,
        MunicipioSelectComponent,
        CentroPobladoSelectComponent
    ],
    providers: [MessageService],
    template: `
        <p-toast />

        <!-- ═══ FILTROS ═══════════════════════════════════════════════════ -->
        <div class="card mb-5">
            <div class="flex items-center justify-between flex-wrap gap-3 mb-5">
                <div>
                    <h2 class="text-2xl font-bold text-surface-900 dark:text-surface-0 flex items-center gap-2">
                        <i class="pi pi-microsoft text-primary-500"></i> Dashboard Estadístico
                    </h2>
                    <p class="text-sm text-surface-500 dark:text-surface-400 mt-1">Análisis interactivo de variables socioeconómicas — selecciona el tipo de gráfico por sección</p>
                </div>
                @if (estadisticas()) {
                    <div class="flex gap-2">
                        <p-button label="Informe Consultoría" icon="pi pi-file-export" severity="secondary" size="small" [loading]="generandoInforme()" (onClick)="generarInformePdf()"></p-button>
                        <p-button label="Generar PDF" icon="pi pi-file-pdf" severity="danger" size="small" [loading]="generando()" (onClick)="generarPdf()"></p-button>
                    </div>
                }
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div>
                    <label class="block mb-1.5 text-sm font-semibold text-surface-700 dark:text-surface-300">Departamento <span class="text-red-500">*</span></label>
                    <app-departamento-select [ngModel]="departamentoId()" (ngModelChange)="onDepartamentoChange($event)"></app-departamento-select>
                </div>
                <div>
                    <label class="block mb-1.5 text-sm font-semibold text-surface-700 dark:text-surface-300">Municipio <span class="text-red-500">*</span></label>
                    <app-municipio-select [departamentoId]="departamentoId()" [ngModel]="municipioId()" (ngModelChange)="onMunicipioChange($event)"></app-municipio-select>
                </div>
                <div>
                    <label class="block mb-1.5 text-sm font-semibold text-surface-700 dark:text-surface-300">Centro Poblado <span class="text-xs font-normal text-surface-400">(opcional)</span></label>
                    <app-centro-poblado-select [municipioId]="municipioId()" [ngModel]="centroPobladoId()" (ngModelChange)="centroPobladoId.set($event)"></app-centro-poblado-select>
                </div>
            </div>
            <div class="flex justify-end">
                <p-button label="Consultar" icon="pi pi-search" severity="info" [loading]="consultando()" [disabled]="!municipioId()" (onClick)="consultar()"></p-button>
            </div>
        </div>

        <!-- ═══ SKELETON LOADING ══════════════════════════════════════════ -->
        @if (consultando()) {
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5 animate-pulse">
                @for (i of [1,2,3,4]; track i) {
                    <div class="bg-surface-100 dark:bg-surface-800 rounded-xl h-28"></div>
                }
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5 animate-pulse">
                @for (i of [1,2,3,4,5,6]; track i) {
                    <div class="bg-surface-100 dark:bg-surface-800 rounded-xl h-72"></div>
                }
            </div>
        }

        <!-- ═══ DASHBOARD ════════════════════════════════════════════════ -->
        @if (!consultando() && estadisticas(); as data) {

            <!-- HERO: Ubicación + KPIs numéricos -->
            <div class="rounded-xl p-6 mb-5 text-white flex flex-wrap items-start justify-between gap-4" style="background:linear-gradient(135deg,#6366f1 0%,#4f46e5 55%,#3730a3 100%)">
                <div>
                    <h3 class="text-2xl font-bold">{{ data.nombre }}</h3>
                    <p class="text-indigo-200 text-sm mt-0.5">{{ data.departamento }}</p>
                    @if (data.grupos.length && !centroPobladoId()) {
                        <div class="flex flex-wrap gap-1.5 mt-3 items-center">
                            <span class="text-xs text-indigo-300">Centros Poblados:</span>
                            @for (g of data.grupos; track g) {
                                <span class="px-2.5 py-1 bg-white/15 hover:bg-white/30 border border-white/20 rounded-full text-xs cursor-pointer transition-colors select-none"
                                      (click)="navegarACentroPoblado(g)" [title]="'Ver detalle de ' + g">
                                    {{ g }} <i class="pi pi-arrow-right text-[10px] opacity-70"></i>
                                </span>
                            }
                        </div>
                    }
                    @if (centroPobladoId()) {
                        <button class="mt-3 px-3 py-1.5 bg-white/20 hover:bg-white/30 border border-white/30 rounded-lg text-xs flex items-center gap-1.5 transition-colors"
                                (click)="volverMunicipio()">
                            <i class="pi pi-arrow-left text-xs"></i> Volver al municipio
                        </button>
                    }
                </div>
                <div class="flex flex-wrap gap-3">
                    <div class="bg-white/10 border border-white/20 rounded-xl px-5 py-3 text-center min-w-[90px]">
                        <div class="text-3xl font-bold">{{ data.total_hogares }}</div>
                        <div class="text-indigo-200 text-xs mt-0.5">Hogares</div>
                    </div>
                    <div class="bg-white/10 border border-white/20 rounded-xl px-5 py-3 text-center min-w-[90px]">
                        <div class="text-3xl font-bold">{{ data.total_cps }}</div>
                        <div class="text-indigo-200 text-xs mt-0.5">Centros Poblados</div>
                    </div>
                    <div class="bg-white/10 border border-white/20 rounded-xl px-5 py-3 text-center min-w-[90px]">
                        <div class="text-3xl font-bold">{{ kpiPrediosTotal() }}</div>
                        <div class="text-indigo-200 text-xs mt-0.5">Predios</div>
                    </div>
                    @if (kpiRatioHogarPredio()) {
                        <div class="bg-white/10 border border-white/20 rounded-xl px-5 py-3 text-center min-w-[90px]">
                            <div class="text-3xl font-bold">{{ kpiRatioHogarPredio() }}</div>
                            <div class="text-indigo-200 text-xs mt-0.5">Tasa Ocupación</div>
                        </div>
                    }
                    <div class="bg-white/10 border border-white/20 rounded-xl px-5 py-3 text-center min-w-[90px]">
                        <div class="text-3xl font-bold">{{ data.estadisticas.estratificacion.total }}</div>
                        <div class="text-indigo-200 text-xs mt-0.5">Estratificados</div>
                    </div>
                </div>
            </div>

            <!-- ── INSIGHT CARDS ── -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
                @if (kpiTipoViviendaDominante(); as k) {
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-home text-green-400"></i> Vivienda Principal
                        </div>
                        <div class="text-sm font-bold text-surface-800 dark:text-surface-100 leading-tight truncate" [title]="k.key">{{ k.key }}</div>
                        <div class="text-2xl font-bold text-green-500 mt-1">{{ k.pct }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">{{ k.val }} de {{ data.total_hogares }} hogares</div>
                    </div>
                }
                @if (kpiTenenciaDominante(); as k) {
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-key text-indigo-400"></i> Tenencia Dominante
                        </div>
                        <div class="text-sm font-bold text-surface-800 dark:text-surface-100 leading-tight truncate" [title]="k.key">{{ k.key }}</div>
                        <div class="text-2xl font-bold text-indigo-500 mt-1">{{ k.pct }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">{{ k.val }} hogares</div>
                    </div>
                }
                @if (kpiEnergiaDominante(); as k) {
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-sun text-yellow-400"></i> Fuente de Energía
                        </div>
                        <div class="text-sm font-bold text-surface-800 dark:text-surface-100 leading-tight truncate" [title]="k.key">{{ k.key }}</div>
                        <div class="text-2xl font-bold text-yellow-500 mt-1">{{ k.pct }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">{{ k.val }} hogares</div>
                    </div>
                }
                @if (kpiEstratosDominante(); as k) {
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-chart-bar text-purple-400"></i> Estrato Dominante
                        </div>
                        <div class="text-sm font-bold text-surface-800 dark:text-surface-100 leading-tight truncate" [title]="k.key">{{ k.key }}</div>
                        <div class="text-2xl font-bold text-purple-500 mt-1">{{ k.pct }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">Total estratificados: {{ data.estadisticas.estratificacion.total }}</div>
                    </div>
                }
            </div>

            <!-- ── ROW 1: Tipo de Vivienda + Tenencia ── -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">

                <!-- Tipo de Vivienda -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-home text-green-500"></i> Tipo de Vivienda
                        </h4>
                        <div class="flex gap-1">
                            @for (t of chartTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeTipoVivienda() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeTipoVivienda.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    @if (tipoViviendaData()) {
                        <p-chart [type]="typeTipoVivienda()" [data]="tipoViviendaData()!" [options]="getOpts(typeTipoVivienda())" [style]="{'height':'220px'}"></p-chart>
                        <div class="mt-3 space-y-1.5">
                            @for (item of getLegend(tipoViviendaData()!); track item.label) {
                                <div class="flex items-center gap-2 text-xs">
                                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                    <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                    <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                    <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>

                <!-- Tenencia -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-key text-indigo-500"></i> Tenencia
                        </h4>
                        <div class="flex gap-1">
                            @for (t of chartTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeTenencia() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeTenencia.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    @if (tenenciaData()) {
                        <p-chart [type]="typeTenencia()" [data]="tenenciaData()!" [options]="getOpts(typeTenencia())" [style]="{'height':'220px'}"></p-chart>
                        <div class="mt-3 space-y-1.5">
                            @for (item of getLegend(tenenciaData()!); track item.label) {
                                <div class="flex items-center gap-2 text-xs">
                                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                    <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                    <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                    <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>

            </div>

            <!-- ── ROW 2: Material + Energía ── -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">

                <!-- Material de Construcción -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-box text-cyan-500"></i> Material de Construcción
                        </h4>
                        <div class="flex gap-1">
                            @for (t of chartTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeMaterial() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeMaterial.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    @if (materialData()) {
                        <p-chart [type]="typeMaterial()" [data]="materialData()!" [options]="getOpts(typeMaterial())" [style]="{'height':'220px'}"></p-chart>
                        <div class="mt-3 space-y-1.5">
                            @for (item of getLegend(materialData()!); track item.label) {
                                <div class="flex items-center gap-2 text-xs">
                                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                    <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                    <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                    <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>

                <!-- Energía -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-sun text-yellow-400"></i> Fuente de Energía
                        </h4>
                        <div class="flex gap-1">
                            @for (t of chartTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeEnergia() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeEnergia.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    @if (energiaData()) {
                        <p-chart [type]="typeEnergia()" [data]="energiaData()!" [options]="getOpts(typeEnergia())" [style]="{'height':'220px'}"></p-chart>
                        <div class="mt-3 space-y-1.5">
                            @for (item of getLegend(energiaData()!); track item.label) {
                                <div class="flex items-center gap-2 text-xs">
                                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                    <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                    <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                    <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>

            </div>

            <!-- ── ROW 3: Estratificación + Fuerza Laboral ── -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">

                <!-- Estratificación -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-chart-bar text-purple-500"></i> Estratificación
                            <span class="text-xs font-normal text-surface-400">· Total: {{ data.estadisticas.estratificacion.total }}</span>
                        </h4>
                        <div class="flex gap-1">
                            @for (t of chartTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeEstratos() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeEstratos.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    @if (estratosData()) {
                        <p-chart [type]="typeEstratos()" [data]="estratosData()!" [options]="getOpts(typeEstratos())" [style]="{'height':'220px'}"></p-chart>
                        <div class="mt-3 space-y-1.5">
                            @for (item of getLegend(estratosData()!); track item.label) {
                                <div class="flex items-center gap-2 text-xs">
                                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                    <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                    <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                    <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>

                <!-- Fuerza Laboral -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-users text-blue-500"></i> Fuerza Laboral
                        </h4>
                        <div class="flex gap-1">
                            @for (t of chartTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeFuerzaLaboral() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeFuerzaLaboral.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    @if (fuerzaLaboralData()) {
                        <p-chart [type]="typeFuerzaLaboral()" [data]="fuerzaLaboralData()!" [options]="getOpts(typeFuerzaLaboral())" [style]="{'height':'220px'}"></p-chart>
                        <div class="mt-3 space-y-1.5">
                            @for (item of getLegend(fuerzaLaboralData()!); track item.label) {
                                <div class="flex items-center gap-2 text-xs">
                                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                    <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                    <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                    <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>

            </div>

            <!-- ── ROW 4: Predios + Combustible ── -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">

                <!-- Predios -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-building text-orange-500"></i> Predios
                        </h4>
                        <div class="flex gap-1">
                            @for (t of chartTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typePredios() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typePredios.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    @if (prediosData()) {
                        <p-chart [type]="typePredios()" [data]="prediosData()!" [options]="getOpts(typePredios())" [style]="{'height':'220px'}"></p-chart>
                        <div class="mt-3 space-y-1.5">
                            @for (item of getLegend(prediosData()!); track item.label) {
                                <div class="flex items-center gap-2 text-xs">
                                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                    <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                    <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                    <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>

                <!-- Gastos por Combustible -->
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-bolt text-yellow-500"></i> Gastos por Combustible
                        </h4>
                        <div class="flex gap-1">
                            @for (t of chartTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeCombustible() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeCombustible.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    @if (combustibleData()) {
                        <p-chart [type]="typeCombustible()" [data]="combustibleData()!" [options]="getOpts(typeCombustible())" [style]="{'height':'220px'}"></p-chart>
                        <div class="mt-3 space-y-1.5">
                            @for (item of getLegendCurrency(combustibleData()!); track item.label) {
                                <div class="flex items-center gap-2 text-xs">
                                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                    <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                    <span class="font-semibold text-surface-700 dark:text-surface-300 text-right">{{ item.value }}</span>
                                    <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                </div>
                            }
                        </div>
                    }
                </div>

            </div>

            <!-- ── ACTIVIDADES POR GRUPO (ancho completo, barra apilada/agrupada) ── -->
            @if (actividadesData()) {
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-briefcase text-rose-500"></i> Actividades por Grupo
                        </h4>
                        <div class="flex gap-1">
                            @for (t of stackedTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeActividadesMode() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeActividadesMode.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    <p-chart type="bar" [data]="actividadesData()!" [options]="getStackedOpts(typeActividadesMode() === 'stacked')" [style]="{'height':'300px'}"></p-chart>
                </div>
            }

            <!-- ── TIPO VIVIENDA POR GRUPO (solo nivel municipio, ≥2 grupos) ── -->
            @if (!centroPobladoId() && data.grupos.length > 1 && viviendaGrupoData()) {
                <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-5">
                    <div class="flex items-center justify-between mb-3">
                        <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                            <i class="pi pi-home text-green-500"></i> Tipo de Vivienda por Centro Poblado
                            <span class="text-xs font-normal text-surface-400">— comparación entre grupos</span>
                        </h4>
                        <div class="flex gap-1">
                            @for (t of stackedTypes; track t.value) {
                                <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                    [class]="typeViviendaGrupoMode() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                    (click)="typeViviendaGrupoMode.set(t.value)" [title]="t.title">
                                    <i [class]="t.icon + ' text-xs'"></i>
                                </button>
                            }
                        </div>
                    </div>
                    <p-chart type="bar" [data]="viviendaGrupoData()!" [options]="getStackedOpts(typeViviendaGrupoMode() === 'stacked')" [style]="{'height':'300px'}"></p-chart>
                </div>
            }

            <!-- ═══ CONSULTORÍA: DEMOGRAFÍA · INGRESOS · MANZANAS ══════════════ -->
            @if (consultoria(); as cons) {

                <!-- ── DIVISOR: DEMOGRAFÍA ──────────────────────────────────── -->
                <div class="flex items-center gap-3 my-6">
                    <div class="h-px flex-1 bg-surface-200 dark:bg-surface-700"></div>
                    <div class="flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700">
                        <i class="pi pi-users text-violet-600 dark:text-violet-400 text-sm"></i>
                        <span class="text-sm font-bold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Análisis Demográfico</span>
                    </div>
                    <div class="h-px flex-1 bg-surface-200 dark:bg-surface-700"></div>
                </div>

                <!-- KPI Demografía -->
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-calendar text-violet-400"></i> Edad Promedio
                        </div>
                        <div class="text-2xl font-bold text-violet-600 dark:text-violet-400 mt-1">{{ cons.secciones.demografia.edad_promedio.toFixed(1) }} años</div>
                        <div class="text-xs text-surface-400 mt-0.5">promedio de la población</div>
                    </div>
                    @if (kpiSexoDominante(); as k) {
                        <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                            <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                <i class="pi pi-user text-violet-400"></i> Sexo Predominante
                            </div>
                            <div class="text-sm font-bold text-surface-800 dark:text-surface-100 truncate" [title]="k.key">{{ k.key }}</div>
                            <div class="text-2xl font-bold text-violet-500 mt-1">{{ k.pct }}</div>
                            <div class="text-xs text-surface-400 mt-0.5">{{ k.val }} personas</div>
                        </div>
                    }
                </div>

                <!-- Sexo + Rangos de Edad -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                    <!-- Distribución por Sexo -->
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                        <div class="flex items-center justify-between mb-3">
                            <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                <i class="pi pi-user text-violet-500"></i> Distribución por Sexo
                            </h4>
                            <div class="flex gap-1">
                                @for (t of chartTypes; track t.value) {
                                    <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                        [class]="typeSexo() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                        (click)="typeSexo.set(t.value)" [title]="t.title">
                                        <i [class]="t.icon + ' text-xs'"></i>
                                    </button>
                                }
                            </div>
                        </div>
                        @if (sexoData()) {
                            <p-chart [type]="typeSexo()" [data]="sexoData()!" [options]="getOpts(typeSexo())" [style]="{'height':'220px'}"></p-chart>
                            <div class="mt-3 space-y-1.5">
                                @for (item of getLegend(sexoData()!); track item.label) {
                                    <div class="flex items-center gap-2 text-xs">
                                        <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                        <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                        <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                        <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                    </div>
                                }
                            </div>
                        }
                    </div>
                    <!-- Rangos de Edad -->
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                        <div class="flex items-center justify-between mb-3">
                            <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                <i class="pi pi-chart-bar text-violet-500"></i> Distribución por Edad
                            </h4>
                            <div class="flex gap-1">
                                @for (t of chartTypes; track t.value) {
                                    <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                        [class]="typeEdadRangos() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                        (click)="typeEdadRangos.set(t.value)" [title]="t.title">
                                        <i [class]="t.icon + ' text-xs'"></i>
                                    </button>
                                }
                            </div>
                        </div>
                        @if (edadRangosData()) {
                            <p-chart [type]="typeEdadRangos()" [data]="edadRangosData()!" [options]="getOpts(typeEdadRangos())" [style]="{'height':'220px'}"></p-chart>
                            <div class="mt-3 space-y-1.5">
                                @for (item of getLegend(edadRangosData()!); track item.label) {
                                    <div class="flex items-center gap-2 text-xs">
                                        <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                        <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                        <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                        <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                    </div>
                                }
                            </div>
                        }
                    </div>
                </div>

                <!-- Sexo × Ocupación (ancho completo) -->
                @if (sexoXOcupacionData()) {
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 mb-5">
                        <div class="flex items-center justify-between mb-3">
                            <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                <i class="pi pi-briefcase text-violet-500"></i> Distribución de Ocupaciones por Sexo
                            </h4>
                            <div class="flex gap-1">
                                @for (t of stackedTypes; track t.value) {
                                    <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                        [class]="typeSexoOcupMode() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                        (click)="typeSexoOcupMode.set(t.value)" [title]="t.title">
                                        <i [class]="t.icon + ' text-xs'"></i>
                                    </button>
                                }
                            </div>
                        </div>
                        <p-chart type="bar" [data]="sexoXOcupacionData()!" [options]="getStackedOpts(typeSexoOcupMode() === 'stacked')" [style]="{'height':'280px'}"></p-chart>
                    </div>
                }

                <!-- ── DIVISOR: INGRESOS ─────────────────────────────────────── -->
                <div class="flex items-center gap-3 my-6">
                    <div class="h-px flex-1 bg-surface-200 dark:bg-surface-700"></div>
                    <div class="flex items-center gap-2 px-4 py-1.5 rounded-full bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700">
                        <i class="pi pi-dollar text-green-600 dark:text-green-400 text-sm"></i>
                        <span class="text-sm font-bold text-green-700 dark:text-green-300 uppercase tracking-wide">Análisis de Ingresos</span>
                    </div>
                    <div class="h-px flex-1 bg-surface-200 dark:bg-surface-700"></div>
                </div>

                <!-- KPI Ingresos -->
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-dollar text-green-400"></i> Ingreso Promedio
                        </div>
                        <div class="text-base font-bold text-green-600 dark:text-green-400 mt-1 leading-tight">{{ formatCurrency(cons.secciones.ingresos.promedio_general) }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">promedio mensual / hogar</div>
                    </div>
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-chart-line text-teal-400"></i> Mediana Ingreso
                        </div>
                        <div class="text-base font-bold text-teal-600 dark:text-teal-400 mt-1 leading-tight">{{ formatCurrency(cons.secciones.ingresos.mediana_general) }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">mediana mensual / hogar</div>
                    </div>
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-info-circle text-blue-400"></i> SMMLV Referencia
                        </div>
                        <div class="text-base font-bold text-blue-600 dark:text-blue-400 mt-1 leading-tight">{{ formatCurrency(cons.secciones.ingresos.smmlv_referencia) }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">salario mínimo mensual</div>
                    </div>
                    @if (kpiPctBajoSmmlv(); as v) {
                        <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                            <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                <i class="pi pi-exclamation-triangle text-red-400"></i> Bajo SMMLV
                            </div>
                            <div class="text-2xl font-bold text-red-500 mt-1">{{ v }}</div>
                            <div class="text-xs text-surface-400 mt-0.5">hogares sin ingreso o &lt; 1 SMMLV</div>
                        </div>
                    }
                </div>

                <!-- Rangos de Ingreso + Ingreso por Estrato -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                    <!-- Rangos de Ingreso -->
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                        <div class="flex items-center justify-between mb-3">
                            <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                <i class="pi pi-chart-bar text-green-500"></i> Hogares por Rango de Ingreso
                            </h4>
                            <div class="flex gap-1">
                                @for (t of chartTypes; track t.value) {
                                    <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                        [class]="typeIngresosRangos() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                        (click)="typeIngresosRangos.set(t.value)" [title]="t.title">
                                        <i [class]="t.icon + ' text-xs'"></i>
                                    </button>
                                }
                            </div>
                        </div>
                        @if (ingresosRangosData()) {
                            <p-chart [type]="typeIngresosRangos()" [data]="ingresosRangosData()!" [options]="getOpts(typeIngresosRangos())" [style]="{'height':'220px'}"></p-chart>
                            <div class="mt-3 space-y-1.5">
                                @for (item of getLegend(ingresosRangosData()!); track item.label) {
                                    <div class="flex items-center gap-2 text-xs">
                                        <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                        <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                        <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }} hogares</span>
                                        <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                    </div>
                                }
                            </div>
                        }
                    </div>
                    <!-- Ingreso Promedio por Estrato -->
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                        <div class="flex items-center justify-between mb-3">
                            <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                <i class="pi pi-star text-green-500"></i> Ingreso Promedio por Estrato
                            </h4>
                            <div class="flex gap-1">
                                @for (t of chartTypes; track t.value) {
                                    <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                        [class]="typeIngresoEstrato() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                        (click)="typeIngresoEstrato.set(t.value)" [title]="t.title">
                                        <i [class]="t.icon + ' text-xs'"></i>
                                    </button>
                                }
                            </div>
                        </div>
                        @if (ingresosPorEstratoData()) {
                            <p-chart [type]="typeIngresoEstrato()" [data]="ingresosPorEstratoData()!" [options]="getOpts(typeIngresoEstrato())" [style]="{'height':'220px'}"></p-chart>
                            <div class="mt-3 space-y-1.5">
                                @for (item of getLegendCurrency(ingresosPorEstratoData()!); track item.label) {
                                    <div class="flex items-center gap-2 text-xs">
                                        <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                        <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                        <span class="font-semibold text-surface-700 dark:text-surface-300 text-right">{{ item.value }}</span>
                                    </div>
                                }
                            </div>
                        }
                    </div>
                </div>

                <!-- Ingreso por Tipo Vivienda + por Grupo -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                    <!-- Ingreso por Tipo de Vivienda -->
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                        <div class="flex items-center justify-between mb-3">
                            <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                <i class="pi pi-home text-green-500"></i> Ingreso Promedio por Tipo de Vivienda
                            </h4>
                            <div class="flex gap-1">
                                @for (t of chartTypes; track t.value) {
                                    <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                        [class]="typeIngresoVivienda() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                        (click)="typeIngresoVivienda.set(t.value)" [title]="t.title">
                                        <i [class]="t.icon + ' text-xs'"></i>
                                    </button>
                                }
                            </div>
                        </div>
                        @if (ingresosPorViviendaData()) {
                            <p-chart [type]="typeIngresoVivienda()" [data]="ingresosPorViviendaData()!" [options]="getOpts(typeIngresoVivienda())" [style]="{'height':'220px'}"></p-chart>
                            <div class="mt-3 space-y-1.5">
                                @for (item of getLegendCurrency(ingresosPorViviendaData()!); track item.label) {
                                    <div class="flex items-center gap-2 text-xs">
                                        <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                        <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                        <span class="font-semibold text-surface-700 dark:text-surface-300 text-right">{{ item.value }}</span>
                                    </div>
                                }
                            </div>
                        }
                    </div>
                    <!-- Ingreso por Grupo/CP -->
                    @if (ingresosPorGrupoData()) {
                        <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                            <div class="flex items-center justify-between mb-3">
                                <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                    <i class="pi pi-map-marker text-green-500"></i> Ingreso Promedio por Centro Poblado
                                </h4>
                                <div class="flex gap-1">
                                    @for (t of chartTypes; track t.value) {
                                        <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                            [class]="typeIngresoGrupo() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                            (click)="typeIngresoGrupo.set(t.value)" [title]="t.title">
                                            <i [class]="t.icon + ' text-xs'"></i>
                                        </button>
                                    }
                                </div>
                            </div>
                            <p-chart [type]="typeIngresoGrupo()" [data]="ingresosPorGrupoData()!" [options]="getOpts(typeIngresoGrupo())" [style]="{'height':'220px'}"></p-chart>
                            <div class="mt-3 space-y-1.5">
                                @for (item of getLegendCurrency(ingresosPorGrupoData()!); track item.label) {
                                    <div class="flex items-center gap-2 text-xs">
                                        <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                        <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                        <span class="font-semibold text-surface-700 dark:text-surface-300 text-right">{{ item.value }}</span>
                                    </div>
                                }
                            </div>
                        </div>
                    }
                </div>

                <!-- ── DIVISOR: MANZANAS Y PREDIOS ───────────────────────────── -->
                <div class="flex items-center gap-3 my-6">
                    <div class="h-px flex-1 bg-surface-200 dark:bg-surface-700"></div>
                    <div class="flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700">
                        <i class="pi pi-map text-orange-600 dark:text-orange-400 text-sm"></i>
                        <span class="text-sm font-bold text-orange-700 dark:text-orange-300 uppercase tracking-wide">Manzanas y Predios</span>
                    </div>
                    <div class="h-px flex-1 bg-surface-200 dark:bg-surface-700"></div>
                </div>

                <!-- KPI Manzanas -->
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-th-large text-orange-400"></i> Total Manzanas
                        </div>
                        <div class="text-3xl font-bold text-orange-500 mt-1">{{ cons.secciones.manzana_predio.total_manzanas }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">manzanas registradas</div>
                    </div>
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4">
                        <div class="text-xs font-semibold text-surface-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                            <i class="pi pi-building text-orange-400"></i> Densidad Promedio
                        </div>
                        <div class="text-3xl font-bold text-orange-500 mt-1">{{ cons.secciones.manzana_predio.densidad_promedio.toFixed(1) }}</div>
                        <div class="text-xs text-surface-400 mt-0.5">predios por manzana</div>
                    </div>
                </div>

                <!-- Predios por Manzana + Comparación por Grupo -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                    <!-- Predios por Manzana -->
                    <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                        <div class="flex items-center justify-between mb-3">
                            <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                <i class="pi pi-th-large text-orange-500"></i> Predios por Manzana
                            </h4>
                            <div class="flex gap-1">
                                @for (t of chartTypes; track t.value) {
                                    <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                        [class]="typePrediosManzana() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                        (click)="typePrediosManzana.set(t.value)" [title]="t.title">
                                        <i [class]="t.icon + ' text-xs'"></i>
                                    </button>
                                }
                            </div>
                        </div>
                        @if (prediosPorManzanaData()) {
                            <p-chart [type]="typePrediosManzana()" [data]="prediosPorManzanaData()!" [options]="getOpts(typePrediosManzana())" [style]="{'height':'220px'}"></p-chart>
                            <div class="mt-3 space-y-1.5">
                                @for (item of getLegend(prediosPorManzanaData()!); track item.label) {
                                    <div class="flex items-center gap-2 text-xs">
                                        <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background-color]="item.color"></span>
                                        <span class="flex-1 text-surface-600 dark:text-surface-400 truncate">{{ item.label }}</span>
                                        <span class="font-semibold text-surface-700 dark:text-surface-300">{{ item.value }}</span>
                                        <span class="text-surface-400 w-12 text-right">{{ item.pct }}</span>
                                    </div>
                                }
                            </div>
                        }
                    </div>
                    <!-- Manzanas por Grupo (solo si hay múltiples grupos) -->
                    @if (manzanaPorGrupoData()) {
                        <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5">
                            <div class="flex items-center justify-between mb-3">
                                <h4 class="text-sm font-bold text-surface-800 dark:text-surface-100 flex items-center gap-2">
                                    <i class="pi pi-map text-orange-500"></i> Manzanas por Centro Poblado
                                    <span class="text-xs font-normal text-surface-400">— distribución comparada</span>
                                </h4>
                                <div class="flex gap-1">
                                    @for (t of stackedTypes; track t.value) {
                                        <button class="w-7 h-7 rounded flex items-center justify-center transition-all"
                                            [class]="typeManzanaGrupoMode() === t.value ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-700 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-600'"
                                            (click)="typeManzanaGrupoMode.set(t.value)" [title]="t.title">
                                            <i [class]="t.icon + ' text-xs'"></i>
                                        </button>
                                    }
                                </div>
                            </div>
                            <p-chart type="bar" [data]="manzanaPorGrupoData()!" [options]="getStackedOpts(typeManzanaGrupoMode() === 'stacked')" [style]="{'height':'220px'}"></p-chart>
                        </div>
                    }
                </div>

            }

        }
    `
})
export class ReporteDashboard {

    // ── Paleta de colores ────────────────────────────────────────────
    readonly PALETTE = [
        '#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4',
        '#a855f7', '#f97316', '#14b8a6', '#ec4899', '#64748b', '#84cc16', '#e11d48'
    ];

    // ── Opciones de tipo de gráfico ──────────────────────────────────
    readonly chartTypes: { value: ChartType; icon: string; title: string }[] = [
        { value: 'pie',      icon: 'pi pi-chart-pie', title: 'Torta'  },
        { value: 'doughnut', icon: 'pi pi-circle',    title: 'Dona'   },
        { value: 'bar',      icon: 'pi pi-chart-bar', title: 'Barras' },
    ];
    readonly stackedTypes: { value: StackedMode; icon: string; title: string }[] = [
        { value: 'stacked', icon: 'pi pi-chart-bar', title: 'Apilado'  },
        { value: 'grouped', icon: 'pi pi-bars',       title: 'Agrupado' },
    ];

    // ── Filtros ──────────────────────────────────────────────────────
    departamentoId  = signal<number | null>(null);
    municipioId     = signal<number | null>(null);
    centroPobladoId = signal<number | null>(null);

    // ── Estado de carga ──────────────────────────────────────────────
    generando          = signal(false);
    generandoInforme   = signal(false);
    consultando        = signal(false);
    estadisticas       = signal<EstadisticasResponse | null>(null);
    consultoria        = signal<ConsultoriaResponse | null>(null);
    centrosPobladosMap = signal<Map<string, number>>(new Map());

    // ── Tipo de gráfico por sección ──────────────────────────────────
    typeTipoVivienda      = signal<ChartType>('pie');
    typeTenencia          = signal<ChartType>('doughnut');
    typeMaterial          = signal<ChartType>('pie');
    typeEnergia           = signal<ChartType>('doughnut');
    typeEstratos          = signal<ChartType>('doughnut');
    typeFuerzaLaboral     = signal<ChartType>('bar');
    typePredios           = signal<ChartType>('doughnut');
    typeCombustible       = signal<ChartType>('bar');
    typeActividadesMode   = signal<StackedMode>('stacked');
    typeViviendaGrupoMode = signal<StackedMode>('stacked');

    // ── Tipo de gráfico — Consultoría ─────────────────────────────
    typeSexo             = signal<ChartType>('doughnut');
    typeEdadRangos       = signal<ChartType>('bar');
    typeSexoOcupMode     = signal<StackedMode>('grouped');
    typeIngresosRangos   = signal<ChartType>('bar');
    typeIngresoEstrato   = signal<ChartType>('bar');
    typeIngresoVivienda  = signal<ChartType>('bar');
    typeIngresoGrupo     = signal<ChartType>('bar');
    typePrediosManzana   = signal<ChartType>('bar');
    typeManzanaGrupoMode = signal<StackedMode>('stacked');

    // ── Datos de gráficos (computed) ─────────────────────────────────
    tipoViviendaData  = computed(() => { const d = this.estadisticas(); return d ? this.buildSimpleData(d.estadisticas.tipo_vivienda.totales, 0)            : null; });
    tenenciaData      = computed(() => { const d = this.estadisticas(); return d ? this.buildSimpleData(d.estadisticas.tenencia.totales, 2)                 : null; });
    materialData      = computed(() => { const d = this.estadisticas(); return d ? this.buildSimpleData(d.estadisticas.material.totales, 4)                 : null; });
    energiaData       = computed(() => { const d = this.estadisticas(); return d ? this.buildSimpleData(d.estadisticas.energia.totales, 6)                  : null; });
    estratosData      = computed(() => { const d = this.estadisticas(); return d ? this.buildSimpleData(d.estadisticas.estratificacion.distribucion, 1)     : null; });
    fuerzaLaboralData = computed(() => { const d = this.estadisticas(); return d ? this.buildSimpleData(d.estadisticas.fuerza_laboral, 3)                   : null; });
    prediosData       = computed(() => { const d = this.estadisticas(); return d ? this.buildSimpleData(d.estadisticas.predios, 5)                          : null; });
    combustibleData   = computed(() => { const d = this.estadisticas(); return d ? this.buildSimpleData(d.estadisticas.gastos_combustible, 7)               : null; });
    actividadesData   = computed(() => { const d = this.estadisticas(); return d ? this.buildActividadesData(d.estadisticas.actividades)                    : null; });
    viviendaGrupoData = computed(() => {
        const d = this.estadisticas();
        return d ? this.buildTransposedStackedData(d.estadisticas.tipo_vivienda.por_grupo, d.estadisticas.tipo_vivienda.totales) : null;
    });

    // ── KPIs derivados ───────────────────────────────────────────────
    kpiPrediosTotal = computed(() => {
        const d = this.estadisticas();
        return d ? Object.values(d.estadisticas.predios).reduce((a, b) => a + b, 0) : 0;
    });
    kpiTipoViviendaDominante = computed(() => { const d = this.estadisticas(); return d ? this.dominantOf(d.estadisticas.tipo_vivienda.totales)         : null; });
    kpiTenenciaDominante     = computed(() => { const d = this.estadisticas(); return d ? this.dominantOf(d.estadisticas.tenencia.totales)              : null; });
    kpiEnergiaDominante      = computed(() => { const d = this.estadisticas(); return d ? this.dominantOf(d.estadisticas.energia.totales)               : null; });
    kpiEstratosDominante     = computed(() => { const d = this.estadisticas(); return d ? this.dominantOf(d.estadisticas.estratificacion.distribucion)  : null; });
    kpiRatioHogarPredio = computed(() => {
        const d = this.estadisticas();
        const total = this.kpiPrediosTotal();
        return d && total > 0 ? (d.total_hogares / total * 100).toFixed(1) + '%' : null;
    });

    // ── Computed — Demografía ────────────────────────────────────────
    sexoData           = computed(() => { const c = this.consultoria(); return c ? this.buildSimpleData(c.secciones.demografia.sexo, 0)              : null; });
    edadRangosData     = computed(() => { const c = this.consultoria(); return c ? this.buildSimpleData(c.secciones.demografia.edad_rangos, 3)       : null; });
    sexoXOcupacionData = computed(() => { const c = this.consultoria(); return c ? this.buildActividadesData(c.secciones.demografia.sexo_x_ocupacion): null; });

    // ── Computed — Ingresos ────────────────────────────────────────
    ingresosRangosData     = computed(() => { const c = this.consultoria(); return c ? this.buildSimpleData(c.secciones.ingresos.rangos, 1)                : null; });
    ingresosPorEstratoData = computed(() => { const c = this.consultoria(); return c ? this.buildPromedioData(c.secciones.ingresos.por_estrato, 6)         : null; });
    ingresosPorViviendaData= computed(() => { const c = this.consultoria(); return c ? this.buildPromedioData(c.secciones.ingresos.por_tipo_vivienda, 8)   : null; });
    ingresosPorGrupoData   = computed(() => { const c = this.consultoria(); return c ? this.buildPromedioData(c.secciones.ingresos.por_grupo, 2)             : null; });

    // ── Computed — Manzanas ────────────────────────────────────────
    prediosPorManzanaData = computed(() => { const c = this.consultoria(); return c ? this.buildSimpleData(c.secciones.manzana_predio.predios_por_manzana, 4) : null; });
    manzanaPorGrupoData   = computed(() => {
        const c = this.consultoria();
        if (!c) return null;
        const pg = c.secciones.manzana_predio.por_grupo;
        const pm = c.secciones.manzana_predio.predios_por_manzana;
        return Object.keys(pg).length > 1 ? this.buildTransposedStackedData(pg, pm) : null;
    });

    // ── KPIs — Consultoría ─────────────────────────────────────────
    kpiSexoDominante = computed(() => { const c = this.consultoria(); return c ? this.dominantOf(c.secciones.demografia.sexo) : null; });
    kpiPctBajoSmmlv  = computed(() => {
        const c = this.consultoria();
        if (!c) return null;
        const r     = c.secciones.ingresos.rangos;
        const total = Object.values(r).reduce((a, b) => a + b, 0);
        const bajos = (r['Sin ingreso'] ?? 0) + (r['< 1 SMMLV'] ?? 0);
        return total > 0 ? (bajos / total * 100).toFixed(1) + '%' : null;
    });

    constructor(
        private reporteService: ReporteService,
        private messageService: MessageService,
        private centroPobladoService: CentroPobladoService
    ) {}

    // ── Helpers de construcción de datos ────────────────────────────
    buildSimpleData(obj: Record<string, number>, paletteOffset = 0): any {
        const labels = Object.keys(obj);
        const values = Object.values(obj);
        const colors = labels.map((_, i) => this.PALETTE[(i + paletteOffset) % this.PALETTE.length]);
        return { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 0, label: 'Total' }] };
    }

    buildTransposedStackedData(por_grupo: Record<string, Record<string, number>>, totales: Record<string, number>): any {
        const grupos = Object.keys(por_grupo);
        const tipos  = Object.keys(totales);
        return {
            labels: grupos,
            datasets: tipos.map((tipo, i) => ({
                label: tipo,
                data: grupos.map(g => por_grupo[g]?.[tipo] ?? 0),
                backgroundColor: this.PALETTE[i % this.PALETTE.length],
                borderWidth: 0
            }))
        };
    }

    buildActividadesData(actividades: Record<string, Record<string, number>>): any {
        const grupos  = Object.keys(actividades);
        const allCols = [...new Set(grupos.flatMap(g => Object.keys(actividades[g])))];
        return {
            labels: grupos,
            datasets: allCols.map((col, i) => ({
                label: col,
                data: grupos.map(g => actividades[g]?.[col] ?? 0),
                backgroundColor: this.PALETTE[i % this.PALETTE.length],
                borderWidth: 0
            }))
        };
    }

    buildPromedioData(obj: Record<string, { promedio: number; total_hogares: number }>, paletteOffset = 0): any {
        const labels = Object.keys(obj);
        const values = labels.map(k => obj[k].promedio);
        const colors = labels.map((_, i) => this.PALETTE[(i + paletteOffset) % this.PALETTE.length]);
        return { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 0, label: 'Promedio' }] };
    }

    getLegend(data: any): LegendItem[] {
        if (!data?.datasets?.[0]?.data) return [];
        const vals: number[] = data.datasets[0].data;
        const total = vals.reduce((a: number, b: number) => a + b, 0);
        return (data.labels as string[]).map((label, i) => ({
            label,
            value: String(vals[i]),
            pct: total > 0 ? (vals[i] / total * 100).toFixed(1) + '%' : '0%',
            color: data.datasets[0].backgroundColor[i]
        }));
    }

    getLegendCurrency(data: any): LegendItem[] {
        if (!data?.datasets?.[0]?.data) return [];
        const vals: number[] = data.datasets[0].data;
        const total = vals.reduce((a: number, b: number) => a + b, 0);
        return (data.labels as string[]).map((label, i) => ({
            label,
            value: this.formatCurrency(vals[i]),
            pct: total > 0 ? (vals[i] / total * 100).toFixed(1) + '%' : '0%',
            color: data.datasets[0].backgroundColor[i]
        }));
    }

    getOpts(type: string): any {
        const isRadial = type === 'pie' || type === 'doughnut';
        const tooltipCb = {
            label: (ctx: any) => {
                const vals: number[] = ctx.dataset.data;
                const total = vals.reduce((a: number, b: number) => a + b, 0);
                const pct = total > 0 ? ((ctx.raw / total) * 100).toFixed(1) : '0';
                return ` ${ctx.label}: ${ctx.raw} (${pct}%)`;
            }
        };
        if (isRadial) {
            return { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: tooltipCb } } };
        }
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { callbacks: tooltipCb } },
            scales: {
                x: { ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { display: false } },
                y: { ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { color: 'rgba(148,163,184,0.15)' } }
            }
        };
    }

    getStackedOpts(stacked: boolean): any {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', labels: { color: '#94a3b8', boxWidth: 12, font: { size: 11 } } },
                tooltip: { callbacks: { label: (ctx: any) => ` ${ctx.dataset.label}: ${ctx.raw}` } }
            },
            scales: {
                x: { stacked, ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { display: false } },
                y: { stacked, ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { color: 'rgba(148,163,184,0.15)' } }
            }
        };
    }

    dominantOf(obj: Record<string, number>): { key: string; val: number; pct: string } | null {
        const keys = Object.keys(obj);
        if (!keys.length) return null;
        const total = Object.values(obj).reduce((a, b) => a + b, 0);
        const max = keys.reduce((a, b) => obj[a] >= obj[b] ? a : b);
        return { key: max, val: obj[max], pct: total > 0 ? (obj[max] / total * 100).toFixed(1) + '%' : '0%' };
    }

    formatCurrency(val: number): string {
        return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(val);
    }

    // ── Navegación ───────────────────────────────────────────────────
    onDepartamentoChange(val: number | null) {
        this.departamentoId.set(val);
        this.municipioId.set(null);
        this.centroPobladoId.set(null);
        this.estadisticas.set(null);
        this.consultoria.set(null);
    }

    onMunicipioChange(val: number | null) {
        this.municipioId.set(val);
        this.centroPobladoId.set(null);
        this.estadisticas.set(null);
        this.consultoria.set(null);
    }

    volverMunicipio() {
        this.centroPobladoId.set(null);
        this.consultar();
    }

    consultar() {
        const municipioId = this.municipioId();
        if (!municipioId) {
            this.messageService.add({ severity: 'warn', summary: 'Requerido', detail: 'Debe seleccionar al menos un municipio.', life: 3500 });
            return;
        }
        const cpId    = this.centroPobladoId();
        const stats$  = cpId
            ? this.reporteService.getEstadisticasCentroPobladoDatos(cpId)
            : this.reporteService.getEstadisticasMunicipioDatos(municipioId);
        const consul$ = cpId
            ? this.reporteService.getConsultoriaCentroPoblado(cpId)
            : this.reporteService.getConsultoriaMunicipio(municipioId);

        this.consultando.set(true);
        this.estadisticas.set(null);
        this.consultoria.set(null);
        forkJoin([stats$, consul$]).subscribe({
            next: ([stats, consul]) => {
                this.estadisticas.set(stats);
                this.consultoria.set(consul);
                this.consultando.set(false);
                if (!cpId) this.cargarLookupCentrosPoblados(municipioId);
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
        const req$ = centroPobladoId
            ? this.reporteService.getEstadisticasCentroPoblado(centroPobladoId)
            : this.reporteService.getEstadisticasMunicipio(municipioId);
        const fileName = centroPobladoId ? 'estadisticas-cp.pdf' : 'estadisticas-municipio.pdf';

        this.generando.set(true);
        req$.subscribe({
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
                this.messageService.add({ severity: 'success', summary: 'Listo', detail: 'Reporte generado correctamente.', life: 3000 });
            },
            error: () => {
                this.generando.set(false);
                this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudo generar el reporte.', life: 4500 });
            }
        });
    }

    // ─────────────────────────────────────────────────────────────────
    // INFORME PDF — Estilo Consultoría
    // ─────────────────────────────────────────────────────────────────
    generarInformePdf(): void {
        const data = this.estadisticas();
        const cons = this.consultoria();
        if (!data) return;
        this.generandoInforme.set(true);
        try {
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const W = 210, H = 297, PM = 15, cW = W - PM * 2;
            const fechaStr = new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: '2-digit' });
            let pNum = 1;

            // ── PORTADA ──────────────────────────────────────────────
            doc.setFillColor(67, 56, 202);
            doc.rect(0, 0, W, 55, 'F');
            doc.setFillColor(99, 102, 241);
            doc.rect(0, 47, W, 8, 'F');
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(165, 180, 252);
            doc.text('CONSULTORÍA SOCIOECONÓMICA  ·  INFORME TÉCNICO', PM, 14);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(20);
            doc.setTextColor(255, 255, 255);
            doc.text('ANÁLISIS ESTADÍSTICO', PM, 28);
            doc.text('SOCIOECONÓMICO', PM, 40);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(199, 210, 254);
            doc.text(fechaStr, W - PM, 14, { align: 'right' });

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(22);
            doc.setTextColor(30, 41, 59);
            doc.text(data.nombre, PM, 72);
            doc.setDrawColor(99, 102, 241);
            doc.setLineWidth(0.8);
            doc.line(PM, 75, W - PM, 75);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.setTextColor(71, 85, 105);
            doc.text(`Departamento: ${data.departamento}`, PM, 84);
            doc.text(`Nivel de análisis: ${this.centroPobladoId() ? 'Centro Poblado' : 'Municipio'}`, PM, 92);
            doc.text(`Fecha de generación: ${fechaStr}`, PM, 100);

            // KPIs portada
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(71, 85, 105);
            doc.text('ESTADÍSTICAS GENERALES', PM, 114);
            doc.setDrawColor(226, 232, 240);
            doc.setLineWidth(0.3);
            doc.line(PM, 116, W - PM, 116);

            const coverKpis = [
                { label: 'Total Hogares',    value: String(data.total_hogares),                      r: 99,  g: 102, b: 241 },
                { label: 'Centros Poblados', value: String(data.total_cps),                          r: 34,  g: 197, b: 94  },
                { label: 'Predios',          value: String(this.kpiPrediosTotal()),                  r: 245, g: 158, b: 11  },
                { label: 'Estratificados',   value: String(data.estadisticas.estratificacion.total), r: 168, g: 85,  b: 247 },
            ];
            const kpiW = (cW - 9) / 4;
            coverKpis.forEach((k, i) => {
                const kx = PM + i * (kpiW + 3), ky = 119;
                doc.setFillColor(k.r, k.g, k.b);
                doc.roundedRect(kx, ky, kpiW, 26, 2, 2, 'F');
                doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(255, 255, 255);
                doc.text(k.value, kx + kpiW / 2, ky + 13, { align: 'center' });
                doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
                doc.text(k.label, kx + kpiW / 2, ky + 21, { align: 'center' });
            });

            const tasa = this.kpiRatioHogarPredio();
            if (tasa) {
                doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(71, 85, 105);
                doc.text(`Tasa de Ocupación (hogares / predios): ${tasa}`, PM, 156);
            }

            // Hallazgos clave
            const secY = tasa ? 164 : 156;
            doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(71, 85, 105);
            doc.text('HALLAZGOS CLAVE', PM, secY);
            doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3);
            doc.line(PM, secY + 2, W - PM, secY + 2);

            const insights = [
                { title: 'Tipo de Vivienda Predominante',      kpi: this.kpiTipoViviendaDominante(), c: [99,  102, 241] as [number, number, number] },
                { title: 'Tenencia Dominante',                 kpi: this.kpiTenenciaDominante(),     c: [79,  70,  229] as [number, number, number] },
                { title: 'Fuente de Energía Principal',        kpi: this.kpiEnergiaDominante(),      c: [234, 179, 8  ] as [number, number, number] },
                { title: 'Estrato Socioeconómico Predominante',kpi: this.kpiEstratosDominante(),     c: [168, 85,  247] as [number, number, number] },
            ].filter(x => x.kpi !== null);
            const insW = insights.length ? (cW - (insights.length - 1) * 3) / insights.length : cW;
            insights.forEach((ins, i) => {
                const ix = PM + i * (insW + 3), iy = secY + 5;
                doc.setFillColor(248, 250, 252); doc.roundedRect(ix, iy, insW, 35, 2, 2, 'F');
                doc.setFillColor(...ins.c); doc.roundedRect(ix, iy, insW, 8, 2, 2, 'F');
                doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(255, 255, 255);
                const tl = doc.splitTextToSize(ins.title, insW - 4) as string[];
                doc.text(tl[0], ix + insW / 2, iy + 5.5, { align: 'center' });
                doc.setFontSize(16); doc.setTextColor(...ins.c);
                doc.text(ins.kpi!.pct, ix + insW / 2, iy + 22, { align: 'center' });
                doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(100, 116, 139);
                const ks = ins.kpi!.key.length > 20 ? ins.kpi!.key.slice(0, 20) + '…' : ins.kpi!.key;
                doc.text(ks, ix + insW / 2, iy + 30, { align: 'center' });
            });

            if (!this.centroPobladoId() && data.grupos.length > 0) {
                const listY = secY + 45;
                doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(71, 85, 105);
                doc.text('CENTROS POBLADOS INCLUIDOS', PM, listY);
                doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.line(PM, listY + 2, W - PM, listY + 2);
                doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(30, 41, 59);
                const grpLines = doc.splitTextToSize(data.grupos.join('  ·  '), cW) as string[];
                doc.text(grpLines.slice(0, 4), PM, listY + 8);
            }
            this.pdfFooter(doc, W, H, pNum++, fechaStr);

            // ── SECCIONES ESTADÍSTICAS (2 por página, torta + tabla) ──────
            const secDefs: { title: string; data: any; isCurrency?: boolean }[] = [
                { title: 'Tipo de Vivienda',               data: this.tipoViviendaData()  },
                { title: 'Tenencia de Vivienda',            data: this.tenenciaData()      },
                { title: 'Material de Construcción',        data: this.materialData()      },
                { title: 'Fuente de Energía',               data: this.energiaData()       },
                { title: 'Estratificación Socioeconómica',  data: this.estratosData()      },
                { title: 'Fuerza Laboral',                  data: this.fuerzaLaboralData() },
                { title: 'Predios',                         data: this.prediosData()       },
                { title: 'Gastos por Combustible',          data: this.combustibleData(),  isCurrency: true },
            ];
            for (let i = 0; i < secDefs.length; i += 2) {
                doc.addPage();
                this.pdfPageSubHeader(doc, W, PM, `Sección ${Math.floor(i / 2) + 1}  ·  Análisis Estadístico — ${data.nombre}`);
                if (secDefs[i].data)      this.pdfChartSection(doc, secDefs[i].title,     secDefs[i].data,     PM, cW, 22,  secDefs[i].isCurrency     ?? false);
                if (secDefs[i + 1]?.data) this.pdfChartSection(doc, secDefs[i+1].title,   secDefs[i+1].data,   PM, cW, 153, secDefs[i + 1].isCurrency ?? false);
                this.pdfFooter(doc, W, H, pNum++, fechaStr);
            }

            // Actividades por Grupo (aggregated as pie)
            const actData = this.actividadesData();
            if (actData) {
                doc.addPage();
                this.pdfPageSubHeader(doc, W, PM, `Actividades Económicas  ·  ${data.nombre}`);
                const actPie = this.pdfAggregateStackedToPie(actData);
                this.pdfChartSection(doc, 'Actividades Económicas (distribución total)', actPie, PM, cW, 22, false);
                this.pdfFooter(doc, W, H, pNum++, fechaStr);
            }

            // Tipo Vivienda por Grupo (aggregated as pie)
            const vgData = this.viviendaGrupoData();
            if (!this.centroPobladoId() && (data.grupos?.length ?? 0) > 1 && vgData) {
                doc.addPage();
                this.pdfPageSubHeader(doc, W, PM, `Tipo de Vivienda por Grupo  ·  ${data.nombre}`);
                const vgPie = this.pdfAggregateStackedToPie(vgData);
                this.pdfChartSection(doc, 'Tipo de Vivienda — distribución consolidada', vgPie, PM, cW, 22, false);
                this.pdfFooter(doc, W, H, pNum++, fechaStr);
            }

            // ── SECCIONES CONSULTORÍA ─────────────────────────────────
            if (cons) {
                // ── Demografía ──
                doc.addPage();
                this.pdfSectionDivider(doc, W, PM, 'ANÁLISIS DEMOGRÁFICO', [139, 92, 246]);
                const demKpis: { label: string; value: string; r: number; g: number; b: number }[] = [
                    { label: 'Edad Promedio', value: cons.secciones.demografia.edad_promedio.toFixed(1) + ' años', r: 139, g: 92, b: 246 },
                ];
                const skd = this.kpiSexoDominante();
                if (skd) demKpis.push({ label: 'Sexo Predominante', value: `${skd.key}  ${skd.pct}`, r: 167, g: 139, b: 250 });
                this.pdfKpiBoxRow(doc, demKpis, PM, 17, cW);
                const sexoD = this.sexoData();
                const edadD = this.edadRangosData();
                if (sexoD) this.pdfChartSection(doc, 'Distribución por Sexo',      sexoD, PM, cW, 44,  false);
                if (edadD) this.pdfChartSection(doc, 'Distribución por Edad',      edadD, PM, cW, 165, false);
                this.pdfFooter(doc, W, H, pNum++, fechaStr);

                const sexoOcup = this.sexoXOcupacionData();
                if (sexoOcup) {
                    doc.addPage();
                    this.pdfPageSubHeader(doc, W, PM, `Ocupaciones por Sexo  ·  ${data.nombre}`);
                    const socPie = this.pdfAggregateStackedToPie(sexoOcup);
                    this.pdfChartSection(doc, 'Ocupaciones por sexo — distribución total', socPie, PM, cW, 22, false);
                    this.pdfFooter(doc, W, H, pNum++, fechaStr);
                }

                // ── Ingresos ──
                doc.addPage();
                this.pdfSectionDivider(doc, W, PM, 'ANÁLISIS DE INGRESOS', [34, 197, 94]);
                const ingKpis: { label: string; value: string; r: number; g: number; b: number }[] = [
                    { label: 'Promedio Mensual', value: this.formatCurrency(cons.secciones.ingresos.promedio_general), r: 34,  g: 197, b: 94  },
                    { label: 'Mediana Mensual',  value: this.formatCurrency(cons.secciones.ingresos.mediana_general),  r: 20,  g: 184, b: 166 },
                    { label: 'SMMLV Referencia', value: this.formatCurrency(cons.secciones.ingresos.smmlv_referencia), r: 59,  g: 130, b: 246 },
                ];
                const pctB = this.kpiPctBajoSmmlv();
                if (pctB) ingKpis.push({ label: 'Hogares bajo SMMLV', value: pctB, r: 239, g: 68, b: 68 });
                this.pdfKpiBoxRow(doc, ingKpis, PM, 17, cW);
                const rangosD  = this.ingresosRangosData();
                const estratoD = this.ingresosPorEstratoData();
                if (rangosD)  this.pdfChartSection(doc, 'Hogares por Rango de Ingreso',    rangosD,  PM, cW, 44,  false);
                if (estratoD) this.pdfChartSection(doc, 'Ingreso Promedio por Estrato',     estratoD, PM, cW, 165, true);
                this.pdfFooter(doc, W, H, pNum++, fechaStr);

                const vivD   = this.ingresosPorViviendaData();
                const grupoD = this.ingresosPorGrupoData();
                if (vivD || grupoD) {
                    doc.addPage();
                    this.pdfPageSubHeader(doc, W, PM, `Ingresos — Detalle por Tipo y Grupo  ·  ${data.nombre}`);
                    if (vivD)   this.pdfChartSection(doc, 'Ingreso Promedio por Tipo de Vivienda', vivD,   PM, cW, 22,  true);
                    if (grupoD) this.pdfChartSection(doc, 'Ingreso Promedio por Centro Poblado',   grupoD, PM, cW, 153, true);
                    this.pdfFooter(doc, W, H, pNum++, fechaStr);
                }

                // ── Manzanas y Predios ──
                const manzD = this.prediosPorManzanaData();
                if (manzD || cons.secciones.manzana_predio.total_manzanas > 0) {
                    doc.addPage();
                    this.pdfSectionDivider(doc, W, PM, 'MANZANAS Y PREDIOS', [249, 115, 22]);
                    const manzKpis: { label: string; value: string; r: number; g: number; b: number }[] = [
                        { label: 'Total Manzanas',    value: String(cons.secciones.manzana_predio.total_manzanas),                             r: 249, g: 115, b: 22 },
                        { label: 'Densidad Promedio', value: cons.secciones.manzana_predio.densidad_promedio.toFixed(1) + ' pred/manzana',     r: 234, g: 88,  b: 12 },
                    ];
                    this.pdfKpiBoxRow(doc, manzKpis, PM, 17, cW);
                    if (manzD) this.pdfChartSection(doc, 'Distribución de Predios por Manzana', manzD, PM, cW, 44, false);
                    this.pdfFooter(doc, W, H, pNum++, fechaStr);
                }
            }

            const fname = `Informe-${data.nombre.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ]/g, '-').slice(0, 30)}-${new Date().toISOString().slice(0, 10)}.pdf`;
            doc.save(fname);
            this.messageService.add({ severity: 'success', summary: 'Informe generado', detail: fname, life: 4000 });
        } catch (e) {
            console.error('Error generando informe PDF:', e);
            this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudo generar el informe.', life: 4500 });
        } finally {
            this.generandoInforme.set(false);
        }
    }

    // ── Helpers PDF ───────────────────────────────────────────────────

    /** Dibuja un segmento de torta (sector) usando líneas relativas */
    private pdfPieSlice(doc: jsPDF, cx: number, cy: number, r: number,
                         startRad: number, endRad: number, hexColor: string): void {
        const sweep = endRad - startRad;
        if (Math.abs(sweep) < 0.001) return;
        const steps = Math.max(32, Math.ceil(Math.abs(sweep) * 16));
        const col   = hexColor.replace('#', '');
        doc.setFillColor(parseInt(col.slice(0, 2), 16), parseInt(col.slice(2, 4), 16), parseInt(col.slice(4, 6), 16));
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.4);

        // Construir polígono con coordenadas relativas desde el centro
        const segs: [number, number][] = [];
        let px = cx, py = cy;
        const addPt = (nx: number, ny: number) => { segs.push([nx - px, ny - py]); px = nx; py = ny; };
        addPt(cx + r * Math.cos(startRad), cy + r * Math.sin(startRad));
        for (let s = 1; s <= steps; s++) {
            const a = startRad + sweep * s / steps;
            addPt(cx + r * Math.cos(a), cy + r * Math.sin(a));
        }
        addPt(cx, cy);
        doc.lines(segs, cx, cy, [1, 1], 'FD', false);
    }

    /** Dibuja un gráfico de torta completo con leyenda a 2 columnas */
    private pdfDrawPie(doc: jsPDF, chartData: any, x: number, y: number, w: number, h: number, isCurrency: boolean): void {
        const vals: number[]   = chartData?.datasets?.[0]?.data ?? [];
        const rawC             = chartData?.datasets?.[0]?.backgroundColor ?? [];
        const colors: string[] = Array.isArray(rawC) ? rawC : vals.map(() => rawC as string);
        const labels: string[] = chartData?.labels ?? [];
        const total = vals.reduce((a: number, b: number) => a + b, 0);
        if (total === 0) { this.pdfNoChart(doc, x, y, w, h); return; }

        // Radio máximo que deja espacio para leyenda
        const r  = Math.min(w * 0.30, h * 0.32);
        const cx = x + w / 2;
        const cy = y + r + 5;

        // Dibujar sectores
        let startRad = -Math.PI / 2;
        vals.forEach((val, i) => {
            if (val <= 0) return;
            const sweep = (val / total) * 2 * Math.PI;
            this.pdfPieSlice(doc, cx, cy, r, startRad, startRad + sweep, colors[i] ?? '#64748b');
            startRad += sweep;
        });

        // Círculo de separación
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.5);
        doc.circle(cx, cy, r, 'S');

        // Leyenda — 2 columnas bajo la torta
        const legY = cy + r + 7;
        const colW = w / 2;
        labels.forEach((label, i) => {
            if (i >= 10) return;
            const col = i % 2, row = Math.floor(i / 2);
            const lx  = x + col * colW;
            const ly  = legY + row * 5.8;
            const hex = (colors[i] ?? '#64748b').replace('#', '');
            doc.setFillColor(parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16));
            doc.circle(lx + 2, ly - 1, 1.4, 'F');
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.5);
            doc.setTextColor(51, 65, 85);
            const pct  = ((vals[i] / total) * 100).toFixed(1) + '%';
            const vStr = isCurrency ? this.formatCurrency(vals[i]) : String(vals[i]);
            const lbl  = label.length > 13 ? label.slice(0, 13) + '…' : label;
            doc.text(`${lbl} — ${vStr} (${pct})`, lx + 5.5, ly);
        });
    }

    /** Convierte datos de barra apilada en una sola torta con totales por dataset */
    private pdfAggregateStackedToPie(data: any): any {
        const datasets = data?.datasets ?? [];
        const labels   = datasets.map((ds: any) => ds.label ?? '');
        const vals     = datasets.map((ds: any) => (ds.data as number[]).reduce((a: number, b: number) => a + b, 0));
        const colors   = datasets.map((ds: any) => {
            const bg = ds.backgroundColor;
            return Array.isArray(bg) ? bg[0] : bg;
        });
        return { labels, datasets: [{ data: vals, backgroundColor: colors, borderWidth: 0 }] };
    }

    /** Cabecera de página para secciones temáticas (reemplaza la banda gris estándar) */
    private pdfSectionDivider(doc: jsPDF, W: number, M: number, title: string, rgb: [number, number, number]): void {
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.rect(0, 0, W, 14, 'F');
        doc.setFillColor(Math.min(255, rgb[0] + 35), Math.min(255, rgb[1] + 35), Math.min(255, rgb[2] + 35));
        doc.rect(0, 10, W, 4, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(255, 255, 255);
        doc.text(title, M, 9);
    }

    /** Fila de cajas KPI coloreadas */
    private pdfKpiBoxRow(doc: jsPDF, kpis: { label: string; value: string; r: number; g: number; b: number }[],
                          x: number, y: number, totalW: number): void {
        const boxW = (totalW - (kpis.length - 1) * 3) / kpis.length;
        kpis.forEach((k, i) => {
            const bx = x + i * (boxW + 3);
            doc.setFillColor(k.r, k.g, k.b);
            doc.roundedRect(bx, y, boxW, 21, 2, 2, 'F');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(k.value.length > 12 ? 8 : 11);
            doc.setTextColor(255, 255, 255);
            doc.text(k.value, bx + boxW / 2, y + 10, { align: 'center' });
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.5);
            doc.text(k.label, bx + boxW / 2, y + 17, { align: 'center' });
        });
    }

    private pdfPageSubHeader(doc: jsPDF, W: number, M: number, text: string): void {
        doc.setFillColor(241, 245, 249);
        doc.rect(0, 0, W, 12, 'F');
        doc.setFillColor(99, 102, 241);
        doc.rect(0, 0, 3, 12, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        doc.text(text, M + 3, 7.5);
    }

    /**
     * Sección de gráfica de torta (izquierda) + tabla de datos (derecha).
     * chartH=95mm → Sección total = 8 (cabecera) + 10 (gap) + 95 = 113mm
     */
    private pdfChartSection(
        doc: jsPDF,
        title: string,
        chartData: any,
        M: number,
        cW: number,
        yStart: number,
        isCurrency: boolean
    ): void {
        const halfW  = cW / 2 - 3;
        const tableX = M + halfW + 6;
        const tableW = cW - halfW - 6;
        const chartH = 95;

        // Cabecera
        doc.setFillColor(67, 56, 202);
        doc.roundedRect(M, yStart, cW, 8, 1.5, 1.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(255, 255, 255);
        doc.text(title.toUpperCase(), M + 4, yStart + 5.5);

        const contentY = yStart + 10;

        // ── Torta ──────────────────────────────────────────────────────
        this.pdfDrawPie(doc, chartData, M, contentY, halfW, chartH, isCurrency);

        // ── Tabla ──────────────────────────────────────────────────────
        if (chartData?.datasets?.[0]?.data) {
            const legend  = isCurrency ? this.getLegendCurrency(chartData) : this.getLegend(chartData);
            const total   = (chartData.datasets[0].data as number[]).reduce((a, b) => a + b, 0);
            const maxRows = Math.min(legend.length, 13);

            doc.setFillColor(67, 56, 202);
            doc.roundedRect(tableX, contentY, tableW, 6.5, 1, 1, 'F');
            doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(255, 255, 255);
            doc.text('Categoría',     tableX + 5,            contentY + 4.5);
            doc.text('Valor',         tableX + tableW - 22,  contentY + 4.5, { align: 'center' });
            doc.text('%',             tableX + tableW - 2,   contentY + 4.5, { align: 'right'  });

            legend.slice(0, maxRows).forEach((item, idx) => {
                const ry = contentY + 6.5 + idx * 6;
                if (idx % 2 === 0) { doc.setFillColor(248, 250, 252); doc.rect(tableX, ry, tableW, 6, 'F'); }
                const hex = item.color.replace('#', '');
                doc.setFillColor(parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16));
                doc.circle(tableX + 2.5, ry + 3, 1.3, 'F');
                doc.setFont('helvetica', 'normal'); doc.setFontSize(6.8); doc.setTextColor(30, 41, 59);
                const lbl = item.label.length > 21 ? item.label.slice(0, 21) + '…' : item.label;
                doc.text(lbl,         tableX + 5,            ry + 4.2);
                doc.text(item.value,  tableX + tableW - 22,  ry + 4.2, { align: 'center' });
                doc.setFont('helvetica', 'bold'); doc.setTextColor(99, 102, 241);
                doc.text(item.pct,    tableX + tableW - 2,   ry + 4.2, { align: 'right' });
            });

            const totalRowY = contentY + 6.5 + maxRows * 6;
            if (totalRowY + 6 <= yStart + 113) {
                doc.setFillColor(241, 245, 249); doc.rect(tableX, totalRowY, tableW, 6, 'F');
                doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(30, 41, 59);
                doc.text('TOTAL', tableX + 5, totalRowY + 4.2);
                if (!isCurrency) doc.text(String(total), tableX + tableW - 22, totalRowY + 4.2, { align: 'center' });
                doc.setTextColor(99, 102, 241);
                doc.text('100%', tableX + tableW - 2, totalRowY + 4.2, { align: 'right' });
            }
        }
    }

    private pdfNoChart(doc: jsPDF, x: number, y: number, w: number, h: number): void {
        doc.setFillColor(241, 245, 249); doc.rect(x, y, w, h, 'F');
        doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor(148, 163, 184);
        doc.text('Sin datos', x + w / 2, y + h / 2, { align: 'center' });
    }

    private pdfFooter(doc: jsPDF, W: number, H: number, page: number, fecha: string): void {
        doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3);
        doc.line(M, H - 13, W - M, H - 13);
        doc.setFillColor(99, 102, 241); doc.rect(M, H - 13, 3, 7, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(148, 163, 184);
        doc.text(`Análisis Estadístico Socioeconómico  ·  Generado: ${fecha}`, M + 5, H - 8);
        doc.setFont('helvetica', 'bold'); doc.setTextColor(99, 102, 241);
        doc.text(String(page), W - M, H - 8, { align: 'right' });
    }
}

const M = 15;
