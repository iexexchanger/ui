import { InjectionToken, type Type } from '@angular/core';
import type { UiDynamicEditor, UiDynamicFieldContext, UiDynamicOption } from './dynamic-form.types';

/**
 * Editor adapters receive the same text model and associations as native controls.
 * Multiple choice uses a JSON array and date ranges use two ISO dates separated by a slash.
 */
export interface UiPickerContext extends UiDynamicFieldContext {
    readonly field: UiDynamicEditor;
    readonly required: boolean;
    readonly options: readonly UiDynamicOption[];
}

/**
 * Application-owned picker implementations. A missing registration keeps the native control.
 */
export const UI_FORM_PICKERS = new InjectionToken<
    Partial<Record<UiDynamicEditor['type'], Type<unknown>>>
>('UI_FORM_PICKERS');

/**
 * Decode a multiple selection without accepting objects, duplicate IDs or excessive arrays.
 */
export function uiChoiceValues(value: string): string[] | null {
    if (!value) return [];
    try {
        const choices: unknown = JSON.parse(value);
        if (
            !Array.isArray(choices) ||
            choices.length > 2000 ||
            new Set(choices).size !== choices.length
        )
            return null;
        return choices.every((item: unknown): item is string => typeof item === 'string')
            ? choices
            : null;
    } catch {
        return null;
    }
}

/**
 * ISO calendar dates round-trip only when all Gregorian components exist.
 */
export function validDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(value);
}
