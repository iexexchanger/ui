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
export function getFirstValidationErrorMessage(errors: ValidationErrors | null | undefined): string | null {
    if (!errors) {
        return null;
    }

    if (errors['required'] || errors['requiredTrue']) {
        return $localize`:@@form.validation.required:Поле обязательно для заполнения.`;
    }

    if (errors['email']) {
        return $localize`:@@form.validation.email:Введите корректный email-адрес.`;
    }

    const minLengthMessage = getLengthValidationMessage(errors['minlength'], 'min');
    if (minLengthMessage) {
        return minLengthMessage;
    }

    const maxLengthMessage = getLengthValidationMessage(errors['maxlength'], 'max');
    if (maxLengthMessage) {
        return maxLengthMessage;
    }

    const minValueMessage = getValueValidationMessage(errors['min'], 'min');
    if (minValueMessage) {
        return minValueMessage;
    }

    const maxValueMessage = getValueValidationMessage(errors['max'], 'max');
    if (maxValueMessage) {
        return maxValueMessage;
    }

    if (errors['pattern']) {
        return $localize`:@@form.validation.pattern:Неверный формат значения.`;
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

    return $localize`:@@form.validation.invalid:Значение заполнено некорректно.`;
}

/**
 * Formats a string length error.
 *
 * @param errorValue Error details from the Angular validator.
 * @param mode Type of length constraint.
 * @returns Localized message or null.
 */
function getLengthValidationMessage(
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
        ? $localize`:@@form.validation.minlength:Минимальная длина: ${requiredLength}:requiredLength:.`
        : $localize`:@@form.validation.maxlength:Максимальная длина: ${requiredLength}:requiredLength:.`;
}

/**
 * Formats a numeric constraint error.
 *
 * @param errorValue Error details from the Angular validator.
 * @param mode Type of numeric constraint.
 * @returns Localized message or null.
 */
function getValueValidationMessage(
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
        ? $localize`:@@form.validation.min:Минимальное значение: ${numericValue}:minValue:.`
        : $localize`:@@form.validation.max:Максимальное значение: ${numericValue}:maxValue:.`;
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
