import { Component, computed, OnInit, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Table, TableModule } from 'primeng/table';
import { TableLazyLoadEvent } from 'primeng/types/table';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { ToastModule } from 'primeng/toast';
import { ToolbarModule } from 'primeng/toolbar';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { FiltroHogaresPayload, Hogar, HogarService } from '@/app/pages/service/hogar.service';
import { DepartamentoSelectComponent } from '@/app/shared/components/departamento-select/departamento-select.component';
import { MunicipioSelectComponent } from '@/app/shared/components/municipio-select/municipio-select.component';
import { CentroPobladoSelectComponent } from '@/app/shared/components/centro-poblado-select/centro-poblado-select.component';
import { SexoSelectComponent } from '../../shared/components/sexo-select/sexo-select.component';
import { TipoViviendaSelectComponent } from '../../shared/components/tipo-vivienda-select/tipo-vivienda-select.component';
import { SalarioSelectComponent } from '../../shared/components/salario-select/salario-select.component';
import * as XLSX from 'xlsx';

type HogarWithEncuestador = Hogar & {
    encuestador_nombre?: string;
};

@Component({
    standalone: true,
    imports: [
        CommonModule,
        TableModule,
        FormsModule,
        ButtonModule,
        RippleModule,
        ToastModule,
        ToolbarModule,
        InputTextModule,
        DialogModule,
        ConfirmDialogModule,
        DepartamentoSelectComponent,
        MunicipioSelectComponent,
        CentroPobladoSelectComponent,
        SexoSelectComponent,
        TipoViviendaSelectComponent,
        SalarioSelectComponent
    ],
    template: `
        <p-toast />

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div class="bg-surface-0 dark:bg-surface-800 rounded-xl border border-surface-200 dark:border-surface-700 p-5 flex flex-col gap-2 shadow-sm">
                <div class="flex items-center justify-between">
                    <span class="text-surface-500 dark:text-surface-400 text-sm font-medium">Total Hogares</span>
                    <span class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900">
                        <i class="pi pi-home text-blue-600 dark:text-blue-300 text-lg"></i>
                    </span>
                </div>
                <span class="text-4xl font-bold text-surface-900 dark:text-surface-0">{{ totalHogares() }}</span>
            </div>
            <div class="bg-surface-0 dark:bg-surface-800 rounded-xl border border-surface-200 dark:border-surface-700 p-5 flex flex-col gap-2 shadow-sm">
                <div class="flex items-center justify-between">
                    <span class="text-surface-500 dark:text-surface-400 text-sm font-medium">Con Centro Poblado</span>
                    <span class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-green-100 dark:bg-green-900">
                        <i class="pi pi-check-circle text-green-600 dark:text-green-300 text-lg"></i>
                    </span>
                </div>
                <span class="text-4xl font-bold text-green-600 dark:text-green-400">{{ totalConCentro() }}</span>
            </div>
            <div class="bg-surface-0 dark:bg-surface-800 rounded-xl border border-surface-200 dark:border-surface-700 p-5 flex flex-col gap-2 shadow-sm">
                <div class="flex items-center justify-between">
                    <span class="text-surface-500 dark:text-surface-400 text-sm font-medium">Promedio Edad</span>
                    <span class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-yellow-100 dark:bg-yellow-900">
                        <i class="pi pi-calendar text-yellow-600 dark:text-yellow-300 text-lg"></i>
                    </span>
                </div>
                <span class="text-4xl font-bold text-yellow-600 dark:text-yellow-400">{{ promedioEdad() }}</span>
            </div>
            <div class="bg-surface-0 dark:bg-surface-800 rounded-xl border border-surface-200 dark:border-surface-700 p-5 flex flex-col gap-2 shadow-sm">
                <div class="flex items-center justify-between">
                    <span class="text-surface-500 dark:text-surface-400 text-sm font-medium">Con Salario</span>
                    <span class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900">
                        <i class="pi pi-wallet text-purple-600 dark:text-purple-300 text-lg"></i>
                    </span>
                </div>
                <span class="text-2xl font-bold text-purple-600 dark:text-purple-400">{{ promedioIngreso() }}</span>
            </div>
        </div>

        <div class="bg-surface-0 dark:bg-surface-800 rounded-xl border border-surface-200 dark:border-surface-700 p-5 mb-6 shadow-sm">
            <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4">
                <div>
                    <h5 class="m-0 font-semibold text-lg">Filtros de consulta</h5>
                    <small class="text-surface-500 dark:text-surface-400">Consulta por formulario y ubicación usando el endpoint filtrado.</small>
                </div>
                <div class="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
                    [class]="formularioContextoId() ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200' : 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200'">
                    <i class="pi" [class.pi-check-circle]="formularioContextoId()" [class.pi-exclamation-triangle]="!formularioContextoId()"></i>
                    <span>Formulario: {{ formularioContextoNombre() || 'No seleccionado' }}</span>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label class="block font-semibold mb-2">Departamento</label>
                    <app-departamento-select
                        [(ngModel)]="filtroDepartamentoIdValue"
                        (ngModelChange)="onFiltroDepartamentoChange($event)"
                    />
                </div>

                <div>
                    <label class="block font-semibold mb-2">Municipio</label>
                    <app-municipio-select
                        [(ngModel)]="filtroMunicipioIdValue"
                        [departamentoId]="filtroDepartamentoId()"
                        (ngModelChange)="onFiltroMunicipioChange($event)"
                    />
                </div>

                <div>
                    <label class="block font-semibold mb-2">Centro Poblado</label>
                    <app-centro-poblado-select
                        [(ngModel)]="filtroCentroPobladoIdValue"
                        [municipioId]="filtroMunicipioId()"
                    />
                </div>

                <div>
                    <label class="block font-semibold mb-2">Nombre Persona</label>
                    <input
                        pInputText
                        [(ngModel)]="filtroNombrePersonaValue"
                        (keyup.enter)="buscarHogaresConFiltros()"
                        placeholder="Buscar por nombre..."
                        fluid
                    />
                </div>

                <div>
                    <label class="block font-semibold mb-2">Cédula</label>
                    <input
                        pInputText
                        [(ngModel)]="filtroCedulaValue"
                        (keyup.enter)="buscarHogaresConFiltros()"
                        placeholder="Buscar por cédula..."
                        fluid
                    />
                </div>
            </div>

            <div class="flex flex-wrap gap-2 mt-4">
                <p-button label="Buscar" icon="pi pi-search" severity="primary" [disabled]="!formularioContextoId()" (onClick)="buscarHogaresConFiltros()" />
                <p-button label="Limpiar" icon="pi pi-filter-slash" severity="secondary" [outlined]="true" (onClick)="limpiarFiltrosConsulta()" />
            </div>
        </div>

        <p-toolbar styleClass="mb-6">
            <ng-template #start>
                <p-button label="Nuevo" icon="pi pi-plus" severity="secondary" class="mr-2" (onClick)="openNew()" />
                <p-button
                    severity="secondary"
                    label="Eliminar"
                    icon="pi pi-trash"
                    outlined
                    (onClick)="deleteSelected()"
                    [disabled]="!selectedHogares || !selectedHogares.length"
                />
            </ng-template>
            <ng-template #end>
                <p-button label="Exportar Excel" icon="pi pi-file-excel" severity="success" (onClick)="exportExcel()" />
            </ng-template>
        </p-toolbar>

        <p-table
            #dt
            [value]="hogares()"
            [lazy]="true"
            [lazyLoadOnInit]="false"
            (onLazyLoad)="onLazyLoad($event)"
            [totalRecords]="totalRecords()"
            [first]="first()"
            [rows]="rows()"
            [paginator]="true"
            dataKey="id"
            [(selection)]="selectedHogares"
            [rowHover]="true"
            [showCurrentPageReport]="true"
            currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} hogares"
            [rowsPerPageOptions]="[10, 25, 50]"
            [loading]="loading()"
            [tableStyle]="{ 'min-width': '76rem' }"
        >
            <ng-template #caption>
                <div class="flex items-center justify-between">
                    <h5 class="m-0 font-semibold text-lg">Gestión de Hogares</h5>
                </div>
            </ng-template>

            <ng-template #header>
                <tr>
                    <th style="width: 3rem"><p-tableHeaderCheckbox /></th>
                    <th pSortableColumn="id" style="min-width: 6rem">ID <p-sortIcon field="id" /></th>
                    <th pSortableColumn="nombre_persona" style="min-width: 14rem">Nombre Persona <p-sortIcon field="nombre_persona" /></th>
                    <th pSortableColumn="cedula" style="min-width: 10rem">Cédula <p-sortIcon field="cedula" /></th>
                     <th pSortableColumn="telefono" style="min-width: 10rem">Teléfono <p-sortIcon field="telefono" /></th>
                    <th pSortableColumn="encuestador_nombre" style="min-width: 16rem">Encuestador <p-sortIcon field="encuestador_nombre" /></th>
                    <th pSortableColumn="manzana" style="min-width: 14rem">Manzana <p-sortIcon field="manzana" /></th>
                    <th pSortableColumn="predio" style="min-width: 14rem">Predio <p-sortIcon field="predio" /></th>
                    <th pSortableColumn="departamento.nombre" style="min-width: 12rem">Departamento <p-sortIcon field="departamento.nombre" /></th>
                    <th pSortableColumn="municipio.nombre" style="min-width: 12rem">Municipio <p-sortIcon field="municipio.nombre" /></th>
                    <th pSortableColumn="centro_poblado.nombre" style="min-width: 12rem">Centro Poblado <p-sortIcon field="centro_poblado.nombre" /></th>

                    <th style="min-width: 9rem"></th>
                </tr>
            </ng-template>

            <ng-template #body let-h>
                <tr>
                    <td style="width: 3rem"><p-tableCheckbox [value]="h" /></td>
                    <td>{{ h.id }}</td>
                    <td class="uppercase">{{ h.nombre_persona || '-' }}</td>
                    <td class="uppercase">{{ h.cedula || '-' }}</td>
                    <td class="uppercase">{{ h.telefono || '-' }}</td>
                    <td class="uppercase">{{ h.encuestador_nombre || '-' }}</td>
                    <td class="uppercase">{{ h.manzana || '-' }}</td>
                    <td class="uppercase">{{ h.predio || '-' }}</td>
                    <td class="uppercase">{{ h.departamento?.nombre || ('ID ' + h.departamento_id) }}</td>
                    <td class="uppercase">{{ h.municipio?.nombre || ('ID ' + h.municipio_id) }}</td>
                    <td class="uppercase">{{ h.centro_poblado?.nombre || (h.centro_poblado_id ? ('ID ' + h.centro_poblado_id) : '-') }}</td>


                    <td>
                        <p-button icon="pi pi-pencil" class="mr-2" [rounded]="true" [outlined]="true" (click)="editHogar(h)" pTooltip="Editar" tooltipPosition="top" />
                        <p-button icon="pi pi-trash" severity="danger" [rounded]="true" [outlined]="true" (click)="deleteHogar(h)" pTooltip="Eliminar" tooltipPosition="top" />
                    </td>
                </tr>
            </ng-template>

            <ng-template #emptymessage>
                <tr>
                    <td colspan="12" class="text-center py-10 text-surface-400">
                        <i class="pi pi-inbox text-4xl mb-3 block"></i>
                        No se encontraron hogares.
                    </td>
                </tr>
            </ng-template>
        </p-table>

        <p-dialog [(visible)]="hogarDialog" [style]="{ width: '820px' }" [header]="dialogTitle" [modal]="true" [blockScroll]="false" (onShow)="onDialogShow()">
            <ng-template #content>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div>
                        <label class="block font-semibold mb-2">Departamento <span class="text-red-500">*</span></label>
                        <app-departamento-select [(ngModel)]="selectedDepartamentoId" (ngModelChange)="onDepartamentoChange($event)" />
                        @if (submitted && !selectedDepartamentoId) {
                            <small class="text-red-500">El departamento es requerido.</small>
                        }
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Municipio <span class="text-red-500">*</span></label>
                        <app-municipio-select   [(ngModel)]="hogar.municipio_id" [departamentoId]="selectedDepartamentoId" (ngModelChange)="onMunicipioChange($event)" />
                        @if (submitted && !hogar.municipio_id) {
                            <small class="text-red-500">El municipio es requerido.</small>
                        }
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Centro Poblado</label>
                        <app-centro-poblado-select [(ngModel)]="hogar.centro_poblado_id" [municipioId]="hogar.municipio_id ?? null" />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Nombre Persona <span class="text-red-500">*</span></label>
                        <input pInputText [(ngModel)]="hogar.nombre_persona" (ngModelChange)="hogar.nombre_persona = toUpperText($event)" placeholder="Ej. JUAN PEREZ" maxlength="150" fluid />
                        @if (submitted && !hogar.nombre_persona?.trim()) {
                            <small class="text-red-500">El nombre de la persona es requerido.</small>
                        }
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Cédula <span class="text-red-500">*</span></label>
                        <input pInputText [(ngModel)]="hogar.cedula" (ngModelChange)="hogar.cedula = toUpperText($event)" placeholder="Ej. 12345678" maxlength="30" fluid />
                        @if (submitted && !hogar.cedula?.trim()) {
                            <small class="text-red-500">La cédula es requerida.</small>
                        }
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Manzana</label>
                        <input pInputText [(ngModel)]="hogar.manzana" (ngModelChange)="hogar.manzana = toUpperText($event)" placeholder="Ej. MZ-01" maxlength="100" fluid />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Predio</label>
                        <input pInputText [(ngModel)]="hogar.predio" (ngModelChange)="hogar.predio = toUpperText($event)" placeholder="Ej. PR-01" maxlength="100" fluid />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Teléfono</label>
                        <input pInputText [(ngModel)]="hogar.telefono" (ngModelChange)="hogar.telefono = toUpperText($event)" maxlength="20" fluid />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Estrato</label>
                        <input pInputText [(ngModel)]="hogar.estrato" (ngModelChange)="hogar.estrato = toUpperText($event)" maxlength="20" fluid />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Tipo Vivienda</label>
                        <app-tipo-vivienda-select [(ngModel)]="hogar.tipo_vivienda" />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Edad</label>
                        <input pInputText [(ngModel)]="hogar.edad" maxlength="3" type="number" fluid />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Sexo</label>
                        <app-sexo-select [(ngModel)]="hogar.sexo" />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Ocupación</label>
                        <input pInputText [(ngModel)]="hogar.ocupacion" (ngModelChange)="hogar.ocupacion = toUpperText($event)" maxlength="100" fluid />
                    </div>

                    <div>
                        <label class="block font-semibold mb-2">Salario</label>
                        <app-salario-select [(ngModel)]="hogar.salario" />
                    </div>
                </div>
            </ng-template>

            <ng-template #footer>
                <p-button label="Cancelar" icon="pi pi-times" text (click)="hideDialog()" [disabled]="saving()" />
                <p-button label="Guardar" icon="pi pi-check" (click)="saveHogar()" [loading]="saving()" />
            </ng-template>
        </p-dialog>

        <p-confirmdialog [style]="{ width: '450px' }" />
    `,
    providers: [MessageService, ConfirmationService]
})
export class Hogares implements OnInit {
    hogarDialog = false;
    dialogTitle = 'Nuevo Hogar';

    hogares = signal<HogarWithEncuestador[]>([]);
    totalRecords = signal(0);
    rows = signal(25);
    first = signal(0);
    currentPage = signal(1);
    loading = signal(false);
    saving = signal(false);

    hogar: Partial<Hogar> = {};
    selectedDepartamentoId: number | null = null;
    selectedHogares: HogarWithEncuestador[] | null = null;
    submitted = false;

    formularioContextoId = signal<number | null>(null);
    formularioContextoNombre = signal<string | null>(null);
    filtroDepartamentoId = signal<number | null>(null);
    filtroMunicipioId = signal<number | null>(null);
    filtroCentroPobladoId = signal<number | null>(null);
    filtroNombrePersona = signal('');
    filtroCedula = signal('');

    get filtroDepartamentoIdValue(): number | null {
        return this.filtroDepartamentoId();
    }

    set filtroDepartamentoIdValue(value: number | null) {
        this.filtroDepartamentoId.set(value ?? null);
    }

    get filtroMunicipioIdValue(): number | null {
        return this.filtroMunicipioId();
    }

    set filtroMunicipioIdValue(value: number | null) {
        this.filtroMunicipioId.set(value ?? null);
    }

    get filtroCentroPobladoIdValue(): number | null {
        return this.filtroCentroPobladoId();
    }

    set filtroCentroPobladoIdValue(value: number | null) {
        this.filtroCentroPobladoId.set(value ?? null);
    }

    get filtroNombrePersonaValue(): string {
        return this.filtroNombrePersona();
    }

    set filtroNombrePersonaValue(value: string) {
        this.filtroNombrePersona.set(value ?? '');
    }

    get filtroCedulaValue(): string {
        return this.filtroCedula();
    }

    set filtroCedulaValue(value: string) {
        this.filtroCedula.set(value ?? '');
    }

    totalHogares = computed(() => this.totalRecords());
    totalConCentro = computed(() => this.hogares().filter((h) => !!h.centro_poblado_id).length);
    promedioEdad = computed(() => {
        const edades = this.hogares().map((h) => Number(h.edad)).filter((n) => Number.isFinite(n) && n > 0);
        if (!edades.length) return '-';
        return (edades.reduce((acc, n) => acc + n, 0) / edades.length).toFixed(1);
    });
    promedioIngreso = computed(() => {
        const count = this.hogares().filter((h) => !!h.salario).length;
        return count.toString();
    });

    @ViewChild('dt') dt!: Table;
    @ViewChild(DepartamentoSelectComponent) departamentoSelectComponent?: DepartamentoSelectComponent;
    @ViewChild(MunicipioSelectComponent) municipioSelectComponent?: MunicipioSelectComponent;
    @ViewChild(SexoSelectComponent) sexoSelectComponent?: SexoSelectComponent;
    @ViewChild(TipoViviendaSelectComponent) tipoViviendaSelectComponent?: TipoViviendaSelectComponent;
    @ViewChild(SalarioSelectComponent) salarioSelectComponent?: SalarioSelectComponent;

    private refreshCatalogSelectsOnShow = false;
    private syncLocationSelectsOnShow = false;

    constructor(
        private hogarService: HogarService,
        private messageService: MessageService,
        private confirmationService: ConfirmationService
    ) {}

    ngOnInit() {
        this.hydrateFormularioContexto();
        this.buscarHogaresConFiltros(false);
        this.refreshCatalogSelectsOnShow = false;
    }

    buscarHogaresConFiltros(showWarnings = true) {
        this.first.set(0);
        this.currentPage.set(1);
        this.selectedHogares = null;
        this.cargarHogares(1, this.rows(), showWarnings);
    }

    onLazyLoad(event: TableLazyLoadEvent) {
        const nextRows = event.rows ?? this.rows();
        const nextFirst = event.first ?? 0;
        const nextPage = Math.floor(nextFirst / nextRows) + 1;

        this.first.set(nextFirst);
        this.rows.set(nextRows);
        this.currentPage.set(nextPage);
        this.selectedHogares = null;

        this.cargarHogares(nextPage, nextRows, false);
    }

    private cargarHogares(page: number, perPage: number, showWarnings = true) {
        const formularioId = this.formularioContextoId();
        if (!formularioId) {
            this.hogares.set([]);
            this.totalRecords.set(0);
            this.first.set(0);
            this.currentPage.set(1);
            if (showWarnings) {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Formulario requerido',
                    detail: 'Debes seleccionar y guardar un formulario en el topbar antes de buscar hogares.',
                    life: 4500
                });
            }
            return;
        }

        const payload: FiltroHogaresPayload = {
            formulario_id: formularioId,
            page,
            per_page: perPage
        };

        if (this.filtroDepartamentoId()) {
            payload.departamento_id = this.filtroDepartamentoId() as number;
        }
        if (this.filtroMunicipioId()) {
            payload.municipio_id = this.filtroMunicipioId() as number;
        }
        if (this.filtroCentroPobladoId()) {
            payload.centro_poblado_id = this.filtroCentroPobladoId() as number;
        }
        const nombrePersona = this.filtroNombrePersona().trim();
        if (nombrePersona) {
            payload.nombre = nombrePersona;
        }
        const cedula = this.filtroCedula().trim();
        if (cedula) {
            payload.numerodocumento = cedula;
        }

        this.loading.set(true);
        this.hogarService.filtrar(payload).subscribe({
            next: (response) => {
                const items = Array.isArray(response) ? response : (response?.data ?? []);
                const total = Array.isArray(response) ? items.length : (response?.total ?? items.length);
                const resolvedPerPage = Array.isArray(response) ? perPage : (response?.per_page || perPage);
                const resolvedPage = Array.isArray(response) ? page : (response?.current_page || page);
                const resolvedFirst = Array.isArray(response)
                    ? (resolvedPage - 1) * resolvedPerPage
                    : response?.from
                      ? response.from - 1
                      : (resolvedPage - 1) * resolvedPerPage;

                this.hogares.set(items.map((h) => this.mapHogarWithEncuestador(h)));
                this.totalRecords.set(total);
                this.rows.set(resolvedPerPage);
                this.currentPage.set(resolvedPage);
                this.first.set(Math.max(0, resolvedFirst));
                this.loading.set(false);
            },
            error: () => {
                this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudieron cargar los hogares.', life: 4000 });
                this.loading.set(false);
            }
        });
    }

    limpiarFiltrosConsulta(): void {
        this.filtroDepartamentoId.set(null);
        this.filtroMunicipioId.set(null);
        this.filtroCentroPobladoId.set(null);
        this.filtroNombrePersona.set('');
        this.filtroCedula.set('');
        this.buscarHogaresConFiltros(false);
    }

    onFiltroDepartamentoChange(departamentoId: number | null): void {
        this.filtroDepartamentoId.set(departamentoId);
        this.filtroMunicipioId.set(null);
        this.filtroCentroPobladoId.set(null);
    }

    onFiltroMunicipioChange(municipioId: number | null): void {
        this.filtroMunicipioId.set(municipioId);
        this.filtroCentroPobladoId.set(null);
    }

    private hydrateFormularioContexto(): void {
        const value = Number(localStorage.getItem('contexto_formulario_id'));
        const nombre = (localStorage.getItem('contexto_formulario_nombre') || '').trim();

        if (isNaN(value) || value <= 0) {
            this.formularioContextoId.set(null);
            this.formularioContextoNombre.set(null);
            return;
        }

        this.formularioContextoId.set(value);
        this.formularioContextoNombre.set(nombre || `ID ${value}`);
    }

    openNew() {
        this.hogar = {};
        this.selectedDepartamentoId = null;
        this.submitted = false;
        this.dialogTitle = 'Nuevo Hogar';
        this.refreshCatalogSelectsOnShow = false;
        this.hogarDialog = true;
        this.syncLocationSelectsOnShow = !this.syncLocationSelects();
    }

    editHogar(h: Hogar) {
        this.hogar = this.normalizeHogarTextFields({ ...h });
        this.selectedDepartamentoId = h.departamento_id;
        this.submitted = false;
        this.dialogTitle = 'Editar Hogar';
        this.refreshCatalogSelectsOnShow = true;
        this.hogarDialog = true;
        this.syncLocationSelectsOnShow = !this.syncLocationSelects();
    }

    onDialogShow() {
        if (this.syncLocationSelectsOnShow) {
            this.syncLocationSelectsOnShow = !this.syncLocationSelects();
        }

        if (this.refreshCatalogSelectsOnShow) {
            this.sexoSelectComponent?.setSelectedValue(this.hogar.sexo ?? null);
            this.sexoSelectComponent?.reloadOptions();
            this.tipoViviendaSelectComponent?.setSelectedValue(this.hogar.tipo_vivienda ?? null);
            this.tipoViviendaSelectComponent?.reloadOptions();
            this.salarioSelectComponent?.setSelectedValue(this.hogar.salario ?? null);
            this.salarioSelectComponent?.reloadOptions();
            this.refreshCatalogSelectsOnShow = false;
        }
    }

    private syncLocationSelects(): boolean {
        if (!this.departamentoSelectComponent || !this.municipioSelectComponent) {
            return false;
        }

        this.departamentoSelectComponent.setSelectedDepartamento(this.selectedDepartamentoId);
        this.municipioSelectComponent.setSelectedMunicipio(this.hogar.municipio_id ?? null);
        return true;
    }

    onDepartamentoChange(_departamentoId: number | null) {
        this.hogar.municipio_id = undefined;
        this.hogar.centro_poblado_id = undefined;
    }

    onMunicipioChange(_municipioId: number | null) {
        this.hogar.centro_poblado_id = undefined;
    }

    hideDialog() {
        this.hogarDialog = false;
        this.submitted = false;
        this.selectedDepartamentoId = null;
        this.syncLocationSelectsOnShow = false;
    }

    saveHogar() {
        this.submitted = true;

        this.hogar = this.normalizeHogarTextFields(this.hogar);

        if (!this.selectedDepartamentoId || !this.hogar.municipio_id || !this.hogar.nombre_persona?.trim() || !this.hogar.cedula?.trim()) {
            return;
        }

        const payload = this.cleanPayload({
            departamento_id: this.selectedDepartamentoId,
            municipio_id: this.hogar.municipio_id,
            centro_poblado_id: this.hogar.centro_poblado_id,
            nombre_persona: this.hogar.nombre_persona.trim(),
            cedula: this.hogar.cedula.trim(),
            manzana: this.hogar.manzana?.trim(),
            predio: this.hogar.predio?.trim(),
            telefono: this.hogar.telefono?.trim(),
            estrato: this.hogar.estrato?.trim(),
            tipo_vivienda: this.hogar.tipo_vivienda?.trim(),
            edad: this.hogar.edad,
            sexo: this.hogar.sexo?.trim(),
            ocupacion: this.hogar.ocupacion?.trim(),
            salario: this.hogar.salario?.trim()
        });

        this.saving.set(true);

        if (this.hogar.id) {
            this.hogarService.update(this.hogar.id, payload).subscribe({
                next: (updated) => {
                    const normalizedUpdated = this.mapHogarWithEncuestador(updated);
                    this.hogares.update((list) => list.map((h) => (h.id == normalizedUpdated.id ? normalizedUpdated : h)));
                    this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Hogar actualizado.', life: 3000 });
                    this.hogarDialog = false;
                    this.saving.set(false);
                },
                error: (err) => {
                    const msg = this.getErrorMessage(err, 'No se pudo actualizar el hogar.');
                    this.messageService.add({ severity: 'error', summary: 'Error', detail: msg, life: 4500 });
                    this.saving.set(false);
                }
            });
        } else {
            this.hogarService.create(payload).subscribe({
                next: () => {
                    this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Hogar creado.', life: 3000 });
                    this.hogarDialog = false;
                    this.saving.set(false);
                    this.cargarHogares(this.currentPage(), this.rows(), false);
                },
                error: (err) => {
                    const msg = this.getErrorMessage(err, 'No se pudo crear el hogar.');
                    this.messageService.add({ severity: 'error', summary: 'Error', detail: msg, life: 4500 });
                    this.saving.set(false);
                }
            });
        }
    }

    deleteHogar(h: HogarWithEncuestador) {
        this.confirmationService.confirm({
            message: `¿Estás seguro de eliminar el hogar con cédula <strong>${h.cedula}</strong>?`,
            header: 'Confirmar eliminación',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Sí, eliminar',
            rejectLabel: 'Cancelar',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.hogarService.delete(h.id!).subscribe({
                    next: () => {
                        this.messageService.add({ severity: 'success', summary: 'Eliminado', detail: 'Hogar eliminado.', life: 3000 });
                        const nextPage = this.hogares().length <= 1 && this.currentPage() > 1 ? this.currentPage() - 1 : this.currentPage();
                        this.cargarHogares(nextPage, this.rows(), false);
                    },
                    error: () => {
                        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'No se pudo eliminar el hogar.', life: 4000 });
                    }
                });
            }
        });
    }

    deleteSelected() {
        if (!this.selectedHogares?.length) return;
        this.confirmationService.confirm({
            message: `¿Estás seguro de eliminar los <strong>${this.selectedHogares.length}</strong> hogares seleccionados?`,
            header: 'Confirmar eliminación',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Sí, eliminar',
            rejectLabel: 'Cancelar',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                const ids = this.selectedHogares!.map((h) => h.id!);
                const remainingOnPage = this.hogares().length - ids.length;
                let completed = 0;
                ids.forEach((id) => {
                    this.hogarService.delete(id).subscribe({
                        next: () => {
                            completed++;
                            if (completed == ids.length) {
                                this.selectedHogares = null;
                                this.messageService.add({ severity: 'success', summary: 'Eliminados', detail: 'Hogares eliminados.', life: 3000 });
                                const nextPage = remainingOnPage <= 0 && this.currentPage() > 1 ? this.currentPage() - 1 : this.currentPage();
                                this.cargarHogares(nextPage, this.rows(), false);
                            }
                        }
                    });
                });
            }
        });
    }

    exportExcel() {
        const data = this.hogares().map((h) => ({
            ID: h.id,
            Cedula: h.cedula,
            Nombre: h.nombre_persona ?? '',
            Encuestador: h.encuestador_nombre ?? '',
            Manzana: h.manzana ?? '',
            Predio: h.predio ?? '',
            Departamento: h.departamento?.nombre || `ID ${h.departamento_id}`,
            Municipio: h.municipio?.nombre || `ID ${h.municipio_id}`,
            'Centro Poblado': h.centro_poblado?.nombre || (h.centro_poblado_id ? `ID ${h.centro_poblado_id}` : ''),
            Telefono: h.telefono ?? '',
            Estrato: h.estrato ?? '',
            'Tipo Vivienda': h.tipo_vivienda ?? '',
            Edad: h.edad ?? '',
            Sexo: h.sexo ?? '',
            Ocupacion: h.ocupacion ?? '',
            Salario: h.salario ?? ''
        }));

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Hogares');
        worksheet['!cols'] = [
            { wch: 8 },
            { wch: 16 },
            { wch: 24 },
            { wch: 24 },
            { wch: 18 },
            { wch: 18 },
            { wch: 18 },
            { wch: 22 },
            { wch: 14 },
            { wch: 14 },
            { wch: 10 },
            { wch: 16 },
            { wch: 8 },
            { wch: 8 },
            { wch: 16 },
            { wch: 16 },
            { wch: 14 }
        ];
        XLSX.writeFile(workbook, `Hogares_${new Date().toISOString().slice(0, 10)}.xlsx`);
    }

    private mapHogarWithEncuestador(hogar: Hogar): HogarWithEncuestador {
        const normalized = this.normalizeHogarTextFields(hogar) as HogarWithEncuestador;
        const encuestadorObj = hogar.encuesta?.encuestador;
        const encuestadorFromRel = encuestadorObj
            ? [encuestadorObj.nombre || encuestadorObj.nombres, encuestadorObj.apellido || encuestadorObj.apellidos].filter(Boolean).join(' ').trim()
            : '';
        const encuestador = (normalized as any).encuestador_nombre || encuestadorFromRel;

        return {
            ...normalized,
            encuestador_nombre: encuestador ? this.toUpperText(encuestador) : '-'
        };
    }

    private cleanPayload(payload: Partial<Hogar>): Partial<Hogar> {
        const cleaned: Partial<Hogar> = {};
        Object.entries(payload).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                (cleaned as any)[key] = value;
            }
        });
        return cleaned;
    }

    toUpperText(value: unknown): string {
        return typeof value == 'string' ? value.toUpperCase() : '';
    }

    private normalizeHogarTextFields(hogar: Partial<Hogar>): Partial<Hogar> {
        return {
            ...hogar,
            nombre_persona: this.toUpperText(hogar.nombre_persona),
            cedula: this.toUpperText(hogar.cedula),
            manzana: hogar.manzana !== undefined && hogar.manzana !== null ? this.toUpperText(hogar.manzana) : hogar.manzana,
            predio: hogar.predio !== undefined && hogar.predio !== null ? this.toUpperText(hogar.predio) : hogar.predio,
            telefono: hogar.telefono !== undefined && hogar.telefono !== null ? this.toUpperText(hogar.telefono) : hogar.telefono,
            estrato: hogar.estrato !== undefined && hogar.estrato !== null ? this.toUpperText(hogar.estrato) : hogar.estrato,
            tipo_vivienda: typeof hogar.tipo_vivienda == 'string' ? hogar.tipo_vivienda.trim() : hogar.tipo_vivienda,
            sexo: typeof hogar.sexo == 'string' ? hogar.sexo.trim() : hogar.sexo,
            ocupacion: hogar.ocupacion !== undefined && hogar.ocupacion !== null ? this.toUpperText(hogar.ocupacion) : hogar.ocupacion,
            salario: typeof hogar.salario == 'string' ? hogar.salario.trim() : hogar.salario
        };
    }

    private getErrorMessage(err: any, fallback: string): string {
        const serverMessage = err?.error?.message;
        const validation = err?.error?.errors;

        if (validation && typeof validation == 'object') {
            const first = Object.values(validation)[0] as string[] | undefined;
            if (first?.length) return first[0];
        }

        return serverMessage || fallback;
    }
}
