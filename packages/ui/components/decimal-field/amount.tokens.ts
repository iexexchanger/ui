import { InjectionToken } from '@angular/core';

/**
 * A projected decimal can lose focus before the browser reports which unit was selected.
 * Preserve its complete spelling until the host decides whether to convert the amount.
 */
export const UI_PRESERVE_AMOUNT_DRAFT = new InjectionToken<boolean>('UI_PRESERVE_AMOUNT_DRAFT');
