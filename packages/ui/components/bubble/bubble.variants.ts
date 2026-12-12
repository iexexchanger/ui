import { cn } from '../../utils';
import type { UiBubbleVariant } from './bubble.types';

/**
 * Options for the standalone bubble style factory.
 */
export interface UiBubbleVariantsOptions {
    readonly variant?: UiBubbleVariant;
    readonly className?: string;
}

/**
 * Apply color to the content and keep the outer container transparent for reactions. Only
 * native buttons and links get hover styles. A `destructive` bubble uses a contrasting
 * `error-foreground` because reusing the background color for text on a translucent surface
 * fails WCAG AA. A fallback supports themes without status tokens.
 */
const VARIANT_CLASSES: Readonly<Record<UiBubbleVariant, string>> = {
    default:
        '*:data-[slot=bubble-content]:bg-primary *:data-[slot=bubble-content]:text-primary-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-primary/80',
    secondary:
        '*:data-[slot=bubble-content]:bg-secondary *:data-[slot=bubble-content]:text-secondary-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]',
    muted: '*:data-[slot=bubble-content]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_5%)]',
    tinted: '*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] *:data-[slot=bubble-content]:text-foreground dark:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.88_calc(c*0.5)_h)] dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.35_calc(c*0.5)_h)]',
    outline:
        '*:data-[slot=bubble-content]:border-border *:data-[slot=bubble-content]:bg-background [&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-input/30',
    ghost: 'border-none *:data-[slot=bubble-content]:rounded-none *:data-[slot=bubble-content]:bg-transparent *:data-[slot=bubble-content]:p-0 [&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted/50',
    destructive:
        '*:data-[slot=bubble-content]:bg-destructive/10 *:data-[slot=bubble-content]:text-[color:var(--error-foreground,var(--destructive))] dark:*:data-[slot=bubble-content]:bg-destructive/20 [&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/20 dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/30',
};

/**
 * Builds styles without creating a component or storing hidden state.
 *
 * @param options Color variant and extra application classes.
 * @returns Classes for the outer Bubble container after resolving utility conflicts.
 */
export function bubbleVariants(options: UiBubbleVariantsOptions = {}): string {
    return cn(
        'group/bubble relative flex w-fit max-w-[80%] min-w-0 flex-col gap-1',
        'group-data-[align=end]/message:self-end data-[align=end]:self-end data-[variant=ghost]:max-w-full',
        VARIANT_CLASSES[options.variant ?? 'default'],
        options.className,
    );
}
