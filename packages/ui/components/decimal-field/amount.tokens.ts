import { InjectionToken, type Type } from '@angular/core';

/**
 * A projected decimal can lose focus before the browser reports which unit was selected.
 * Preserve its complete spelling until the host decides whether to convert the amount.
 */
export const UI_PRESERVE_AMOUNT_DRAFT = new InjectionToken<boolean>('UI_PRESERVE_AMOUNT_DRAFT');

/**
 * An installed unit picker reads its enclosing Amount Field. Keeping the component type in
 * the integration lets standalone decimals retain a native fallback without importing Select.
 * @internal
 */
export const UI_AMOUNT_UNIT_PICKER = new InjectionToken<Type<unknown> | null>(
    'UI_AMOUNT_UNIT_PICKER',
);
