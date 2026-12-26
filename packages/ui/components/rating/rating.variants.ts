import {cn} from '../../utils';

import type {
    UiRatingSize,
    UiRatingTone,
} from './rating.types';

/**
 * Options for styling the rating host.
 */
export interface UiRatingHostClassOptions {
    /**
     * Additional CSS classes.
     */
    readonly className?: string | null;
}

/**
 * Options for styling a star.
 */
export interface UiRatingItemClassOptions {
    /**
     * Control size.
     */
    readonly size: UiRatingSize;

    /**
     * Whether the star is active.
     */
    readonly active: boolean;

    /**
     * Whether interaction is blocked.
     */
    readonly blocked: boolean;

    /**
     * Tone of the active star.
     */
    readonly tone: UiRatingTone;
}

/**
 * Options for styling the SVG.
 */
export interface UiRatingIconClassOptions {
    /**
     * Whether the star is active.
     */
    readonly active: boolean;
}

/**
 * Styles the rating host.
 *
 * @param options Host styling options.
 * @returns Host CSS classes.
 */
export function ratingHostClass(options: UiRatingHostClassOptions = {}): string {
    return cn(
        'inline-flex flex-wrap w-fit max-w-full select-none items-center gap-1',
        options.className,
    );
}

/**
 * Styles an individual star wrapper.
 *
 * @param options Star styling options.
 * @returns Wrapper CSS classes.
 */
export function ratingItemClass(options: UiRatingItemClassOptions): string {
    return cn(
        'group/rating-star relative inline-flex shrink-0 items-center justify-center rounded-full outline-none',
        'transition-[color,transform,opacity,filter] duration-200 ease-out',
        'focus-within:ring-[3px] focus-within:ring-ring/40',
        'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40',
        !options.blocked && 'cursor-pointer hover:-translate-y-0.5',
        options.blocked && 'cursor-default',
        options.active ? resolveRatingToneClass(options.tone) : 'text-muted-foreground/40',
        resolveRatingSizeClass(options.size),
    );
}

/**
 * Styles the inner icon.
 *
 * @param options Icon styling options.
 * @returns Icon CSS classes.
 */
export function ratingIconClass(options: UiRatingIconClassOptions): string {
    return cn(
        'pointer-events-none block transition-[transform,fill,stroke,opacity,filter] duration-200 ease-out',
        'group-hover/rating-star:scale-110 group-active/rating-star:scale-95',
        options.active
            ? 'fill-current stroke-current opacity-100 drop-shadow-sm'
            : 'fill-transparent stroke-current opacity-75',
    );
}

/**
 * Resolves size utilities.
 *
 * @param size Requested rating size.
 * @returns Size classes.
 */
function resolveRatingSizeClass(size: UiRatingSize): string {
    switch (size) {
        case 'sm':
            return 'size-7 [&_svg]:size-4';

        case 'lg':
            return 'size-11 [&_svg]:size-7';

        case 'xl':
            return 'size-12 [&_svg]:size-8';

        case 'default':
        default:
            return 'size-9 [&_svg]:size-5';
    }
}

/**
 * Resolves the color of an active star.
 *
 * @param tone Active tone.
 * @returns Color classes.
 */
function resolveRatingToneClass(tone: UiRatingTone): string {
    switch (tone) {
        case 'danger':
            return 'text-destructive';

        case 'warning':
            return 'text-amber-500 dark:text-amber-400';

        case 'primary':
        default:
            return 'text-primary';
    }
}
