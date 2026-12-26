import { sourceText, type UiText } from '../../utils/locale';
import type {ValidationErrors} from '@angular/forms';

/**
 * Normalizes text by trimming whitespace.
 *
 * @param value Original string.
 * @returns Trimmed text or null.
 */
export function normalizeText(value: string | null | undefined): string | null {
    if (typeof value !== 'string') {
        return null;
    }

    const trimmed = value.trim();

    return trimmed.length > 0 ? trimmed : null;
}

/**
 * Combines ARIA references and removes duplicates. Each input may contain multiple space-separated
 * IDs.
 *
 * @param values ID strings to merge.
 * @returns Normalized list of IDs or null.
 */
export function mergeIds(...values: Array<string | null | undefined>): string | null {
    const uniqueIds = new Set<string>();

    for (const value of values) {
        const normalized = normalizeText(value);

        if (!normalized) {
            continue;
        }

        for (const id of normalized.split(/\s+/)) {
            if (id.length > 0) {
                uniqueIds.add(id);
            }
        }
    }

    return uniqueIds.size > 0
        ? Array.from(uniqueIds).join(' ')
        : null;
}

/**
 * Returns the first readable Angular validation error. Russian source messages use `$localize` so
 * Angular can extract stable custom message IDs and apply translations through its standard i18n
 * pipeline.
 *
 * @param errors Angular Forms validation errors.
 * @returns Error text or null.
 */
export function getFirstValidationErrorMessage(errors: ValidationErrors | null | undefined, text: UiText = sourceText): string | null {
    if (!errors) {
        return null;
    }

    if (errors['required'] || errors['requiredTrue']) {
        return text('form.validation.required', $localize`:@@form.validation.required:Поле обязательно для заполнения.`, 'This field is required.');
    }

    if (errors['email']) {
        return text('form.validation.email', $localize`:@@form.validation.email:Введите корректный email-адрес.`, 'Enter a valid email address.');
    }

    const minLengthMessage = getLengthValidationMessage(text, errors['minlength'], 'min');
    if (minLengthMessage) {
        return minLengthMessage;
    }

    const maxLengthMessage = getLengthValidationMessage(text, errors['maxlength'], 'max');
    if (maxLengthMessage) {
        return maxLengthMessage;
    }

    const minValueMessage = getValueValidationMessage(text, errors['min'], 'min');
    if (minValueMessage) {
        return minValueMessage;
    }

    const maxValueMessage = getValueValidationMessage(text, errors['max'], 'max');
    if (maxValueMessage) {
        return maxValueMessage;
    }

    if (errors['pattern']) {
        return text('form.validation.pattern', $localize`:@@form.validation.pattern:Неверный формат значения.`, 'Invalid format.');
    }

    for (const value of Object.values(errors)) {
        if (typeof value === 'string') {
            const normalized = normalizeText(value);

            if (normalized) {
                return normalized;
            }

            continue;
        }

        if (typeof value === 'object' && value !== null) {
            const maybeMessage = value['message'];

            if (typeof maybeMessage === 'string') {
                const normalized = normalizeText(maybeMessage);

                if (normalized) {
                    return normalized;
                }
            }
        }
    }

    return text('form.validation.invalid', $localize`:@@form.validation.invalid:Значение заполнено некорректно.`, 'Enter a valid value.');
}

/**
 * Formats a string length error.
 *
 * @param errorValue Error details from the Angular validator.
 * @param mode Type of length constraint.
 * @returns Localized message or null.
 */
function getLengthValidationMessage(
    text: UiText,
    errorValue: unknown,
    mode: 'min' | 'max',
): string | null {
    if (typeof errorValue !== 'object' || errorValue === null) {
        return null;
    }

    const errorRecord = errorValue as Record<string, unknown>;
    const requiredLength = getFiniteNumber(errorRecord['requiredLength']);

    if (requiredLength === null) {
        return null;
    }

    return mode === 'min'
        ? text('form.validation.minlength', $localize`:@@form.validation.minlength:Минимальная длина: ${requiredLength}:requiredLength:.`, 'Minimum length: {requiredLength}.', undefined, { requiredLength })
        : text('form.validation.maxlength', $localize`:@@form.validation.maxlength:Максимальная длина: ${requiredLength}:requiredLength:.`, 'Maximum length: {requiredLength}.', undefined, { requiredLength });
}

/**
 * Formats a numeric constraint error.
 *
 * @param errorValue Error details from the Angular validator.
 * @param mode Type of numeric constraint.
 * @returns Localized message or null.
 */
function getValueValidationMessage(
    text: UiText,
    errorValue: unknown,
    mode: 'min' | 'max',
): string | null {
    if (typeof errorValue !== 'object' || errorValue === null) {
        return null;
    }

    const errorRecord = errorValue as Record<string, unknown>;
    const numericValue = getFiniteNumber(errorRecord[mode]);

    if (numericValue === null) {
        return null;
    }

    return mode === 'min'
        ? text('form.validation.min', $localize`:@@form.validation.min:Минимальное значение: ${numericValue}:minValue:.`, 'Minimum value: {minValue}.', undefined, { minValue: numericValue })
        : text('form.validation.max', $localize`:@@form.validation.max:Максимальное значение: ${numericValue}:maxValue:.`, 'Maximum value: {maxValue}.', undefined, { maxValue: numericValue });
}

/**
 * Accepts finite numeric values only.
 *
 * @param value Value to inspect.
 * @returns The number or null.
 */
function getFiniteNumber(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value)
        ? value
        : null;
}
