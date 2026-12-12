import { cn } from '../../utils';
import type { UiTableDensity } from '../table/table.types';

/**
 * Maps the three table densities to fixed virtual row heights. No DOM measurement is needed before
 * first render or during SSR.
 */
export const DATA_TABLE_PITCH: Readonly<Record<UiTableDensity, number>> = {
    compact: 32,
    default: 40,
    comfortable: 48,
};

/**
 * Fits narrow flex and grid containers without widening the page.
 * @param className Additional classes supplied by the caller.
 */
export function dataTableClasses(className: string): string {
    return cn('grid w-full min-w-0 gap-3 text-sm text-foreground', className);
}
