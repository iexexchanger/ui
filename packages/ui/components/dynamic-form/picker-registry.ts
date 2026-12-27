import { InjectionToken, inject, type Provider, type Type } from '@angular/core';
import { UI_FORM_PICKERS } from './picker';
import type { UiDynamicEditor } from './dynamic-form.types';

/**
 * Each provider owns a family, including any modes that share its component and bundle.
 * @internal
 */
export const pickerFields = {
    select: ['select', 'multi-select'],
    combobox: ['combobox'],
    date: ['date', 'date-range'],
} as const satisfies Record<string, readonly UiDynamicEditor['type'][]>;

export type PickerFamily = keyof typeof pickerFields;
type Pickers = Partial<Record<UiDynamicEditor['type'], Type<unknown>>>;

/**
 * A null registration opts a subtree out of its inherited picker for this family.
 */
interface Registration {
    readonly family: PickerFamily;
    readonly component: Type<unknown> | null;
}

const registrations = new InjectionToken<readonly Registration[]>('UI_PICKER_REGISTRATIONS');

/**
 * Merge only local registrations over a copy of the nearest ancestor map.
 * The last registration for each family wins without removing unrelated controls.
 */
function resolvePickers(): Pickers {
    const pickers: Pickers = { ...inject(UI_FORM_PICKERS, { optional: true, skipSelf: true }) };
    for (const { family, component } of inject(registrations, { self: true })) {
        for (const type of pickerFields[family]) {
            if (component) pickers[type] = component;
            else delete pickers[type];
        }
    }
    return pickers;
}

/**
 * Compose individual adapters while preserving UI_FORM_PICKERS as a component map
 * for applications that inject the original token directly.
 * @internal
 */
export function registerPicker(family: PickerFamily, component: Type<unknown> | null): Provider {
    return [
        { provide: registrations, multi: true, useValue: { family, component } },
        { provide: UI_FORM_PICKERS, useFactory: resolvePickers },
    ];
}
