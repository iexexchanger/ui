import { cn } from '../../utils';
import type { UiMarkerVariant } from './marker.types';

/**
 * Immutable options for the marker style factory.
 *
 * Caller classes apply last and can adjust position, color, or size without introducing another
 * variant.
 */
export interface UiMarkerVariantsOptions {
    readonly variant?: UiMarkerVariant;
    readonly className?: string | null;
}

const MARKER_BASE_CLASS = cn(
    'group/marker relative flex min-h-4 w-full items-center gap-2 text-start text-sm text-muted-foreground',
    'pointer-coarse:[&:is(a,button)]:min-h-11',
    '[&_svg:not([class*=size-])]:size-4',
    '[a]:underline [a]:underline-offset-3 [a]:hover:text-foreground',
);

/**
 * Borders leave content semantics intact.
 *
 * Pseudo-elements draw divider lines so the text remains accessible to screen readers. Logical
 * spacing works in both LTR and RTL.
 */
const MARKER_VARIANT_CLASSES: Readonly<Record<UiMarkerVariant, string>> = {
    default: '',
    border: 'border-b border-border pb-2',
    separator: cn(
        'before:me-1 before:h-px before:min-w-0 before:flex-1 before:bg-border',
        'after:ms-1 after:h-px after:min-w-0 after:flex-1 after:bg-border',
    ),
};

/**
 * Builds marker classes for the component or a standalone native element.
 *
 * The factory supports SSR without accessing the DOM. `cn` resolves utility conflicts in favor of
 * the caller.
 *
 * @param options Marker variant and additional classes.
 * @returns Final value of the `class` attribute.
 */
export function markerVariants(options: UiMarkerVariantsOptions = {}): string {
    return cn(MARKER_BASE_CLASS, MARKER_VARIANT_CLASSES[options.variant ?? 'default'], options.className);
}
