import { cn } from '../../utils';
import type { UiBadgeVariant } from './badge.types';

/**
 * Styling options for the badge component and standalone compositions.
 *
 * The factory leaves the options unchanged. It accepts `null` for optional custom classes.
 */
export interface UiBadgeVariantsOptions {
    readonly variant?: UiBadgeVariant;
    readonly className?: string | null;
}

/**
 * Shared badge dimensions are 20 px high with 12 px text and a 4 px gap.
 *
 * `data-icon` markers set logical padding that mirrors in RTL. The icon slot measures 1 em and
 * scales with the badge font. Font Awesome fills more of its viewBox, so its artwork uses 5/6
 * of the slot, or 10 px at a 12 px font size. Sizing relative to the wrapper keeps Font Awesome
 * size classes from enlarging the artwork. The wrapper centers icons without affecting
 * unrelated nested components. The focus ring appears only on focus and changes color for
 * `aria-invalid`. Transition only colors and shadow so content changes during loading never
 * animate the width or shift adjacent elements.
 */
const BADGE_BASE_CLASS = cn(
    'group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden',
    'rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap',
    'transition-[color,background-color,border-color,box-shadow] duration-150 ease-in-out motion-reduce:transition-none',
    'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
    'has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5',
    'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
    '[&>svg]:pointer-events-none [&>svg]:size-[1em]! [&>svg]:shrink-0',
    '[&>ui-icon]:inline-flex [&>ui-icon]:size-[1em] [&>ui-icon]:shrink-0',
    '[&>ui-icon]:items-center [&>ui-icon]:justify-center [&>ui-icon]:pointer-events-none',
    '[&>ui-icon>svg[data-provider=fontawesome]]:size-5/6!',
);

/**
 * Complete set of color variants with compile-time key checking.
 *
 * The first four variants change color on hover only for native links. Static badges retain
 * their color, while `ghost` and `link` define hover styles for any host. The translucent
 * `destructive` background uses a separate `error-foreground` token to keep text legible. Older
 * themes without status tokens fall back to `destructive`.
 */
const BADGE_VARIANT_CLASSES: Readonly<Record<UiBadgeVariant, string>> = {
    default: 'bg-primary text-primary-foreground [a]:hover:bg-primary/80',
    secondary: 'bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80',
    destructive: cn(
        'bg-destructive/10 text-[color:var(--error-foreground,var(--destructive))] [a]:hover:bg-destructive/20',
        'focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40',
    ),
    outline: 'border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground',
    ghost: 'hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50',
    link: 'text-primary underline-offset-4 hover:underline',
};

/**
 * Builds consistent badge styles independently of Angular.
 *
 * Combines base utilities and variant styles with caller classes. Caller classes win conflicts,
 * including background and height overrides.
 *
 * @param options Badge variant and optional custom classes.
 * @returns Class string for a native element or component.
 */
export function badgeVariants(options: UiBadgeVariantsOptions = {}): string {
    const variant = options.variant ?? 'default';

    return cn(BADGE_BASE_CLASS, BADGE_VARIANT_CLASSES[variant], options.className);
}
