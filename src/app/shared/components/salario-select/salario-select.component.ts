import { CommonModule } from '@angular/common';
import { Component, forwardRef, OnInit, signal } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CatalogoService } from '@/app/pages/service/catalogo.service';
import { SelectModule } from 'primeng/select';

type Opcion = { label: string; value: string };

@Component({
    selector: 'app-salario-select',
    standalone: true,
    imports: [CommonModule, FormsModule, SelectModule],
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => SalarioSelectComponent),
            multi: true
        }
    ],
    template: `
        <p-select
            appendTo="body"
            [(ngModel)]="selectedOption"
            [options]="opciones()"
            optionLabel="label"
            placeholder="Selecciona salario"
            [filter]="true"
            filterPlaceholder="Buscar salario..."
            [showClear]="true"
            [disabled]="isDisabled"
            fluid
        />
    `
})
export class SalarioSelectComponent implements ControlValueAccessor, OnInit {
    opciones = signal<Opcion[]>([]);
    isDisabled = false;

    private _selectedValue = signal<string | null>(null);
    private onChangeFn: (val: string | null) => void = () => {};
    private onTouchedFn: () => void = () => {};

    constructor(private catalogoService: CatalogoService) {}

    get selectedOption(): Opcion | null {
        const selected = this.normalize(this._selectedValue());
        if (!selected) return null;

        return (
            this.opciones().find((option) => this.normalize(option.value) == selected || this.normalize(option.label) == selected) ?? null
        );
    }

    set selectedOption(option: Opcion | null) {
        this._selectedValue.set(option?.value ?? null);
        this.onChangeFn(this._selectedValue());
        this.onTouchedFn();
    }

    ngOnInit() {
        this.reloadOptions();
    }

    reloadOptions() {
        this.catalogoService.getByCodigoConDetalles('SALARIO').subscribe({
            next: (catalogo) => {
                this.opciones.set(
                    (catalogo.detalles ?? []).map((detalle) => ({
                        label: detalle.nombre,
                        value: detalle.valor
                    }))
                );
            },
            error: () => {
                this.catalogoService.getByCodigoConDetalles('salario').subscribe({
                    next: (catalogo) => {
                        this.opciones.set(
                            (catalogo.detalles ?? []).map((detalle) => ({
                                label: detalle.nombre,
                                value: detalle.valor
                            }))
                        );
                    },
                    error: () => {
                        this.opciones.set([]);
                    }
                });
            }
        });
    }

    setSelectedValue(value: string | null): void {
        this._selectedValue.set(this.normalize(value));
    }

    writeValue(val: string | null): void {
        this._selectedValue.set(this.normalize(val));
    }

    registerOnChange(fn: (val: string | null) => void): void {
        this.onChangeFn = fn;
    }

    registerOnTouched(fn: () => void): void {
        this.onTouchedFn = fn;
    }

    setDisabledState(isDisabled: boolean): void {
        this.isDisabled = isDisabled;
    }

    private normalize(value: string | null | undefined): string | null {
        if (typeof value !== 'string') return null;
        const normalized = value.trim().toUpperCase();
        return normalized || null;
    }
}
