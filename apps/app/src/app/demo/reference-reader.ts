import { InjectionToken } from '@angular/core';

/**
 * Позволяет приложению передать JSON текущего справочника до первого обращения к DOM.
 * Обычная локальная витрина использует HTTP и не зависит от серверного приложения.
 */
export const READ_REFERENCE = new InjectionToken<(path: string) => string | null>('Read reference');
