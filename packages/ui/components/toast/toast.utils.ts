import type {
    UiToastAxisPosition,
    UiToastOffset,
    UiToastPalette,
    UiToastPosition,
    UiToastRecord,
    UiToastType,
    UiToasterConfig,
} from './toast.types';
import { UI_TOASTER_DEFAULT_CONFIG } from './toast.types';

/**
 * Local counter for generating toast IDs.
 */
let toastCounter = Date.now();

/**
 * Generates a new toast ID.
 */
export function createToastId(): number {
    toastCounter += 1;

    return toastCounter;
}

/**
 * Normalizes the visible toast count to a supported value.
 */
export function normalizeVisibleToasts(value: number | null | undefined): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return UI_TOASTER_DEFAULT_CONFIG.visibleToasts;
    }

    return Math.max(1, Math.floor(value));
}

/**
 * Checks whether the duration is finite and suitable for automatic dismissal.
 */
export function isFiniteDuration(duration: number): boolean {
    return Number.isFinite(duration) && duration > 0;
}

/**
 * Converts a value to a CSS length.
 */
export function toCssUnit(
    value: number | string | null | undefined,
    fallback: string,
): string {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return `${value}px`;
    }

    if (typeof value === 'string' && value.trim() !== '') {
        return value;
    }

    return fallback;
}

/**
 * Expands an offset into values for all four edges.
 */
export function normalizeOffset(
    offset: UiToastOffset,
): Record<'top' | 'right' | 'bottom' | 'left', string> {
    const fallback = '16px';

    if (typeof offset === 'number' || typeof offset === 'string') {
        const value = toCssUnit(offset, fallback);

        return {
            top: value,
            right: value,
            bottom: value,
            left: value,
        };
    }

    return {
        top: toCssUnit(offset.top, fallback),
        right: toCssUnit(offset.right, fallback),
        bottom: toCssUnit(offset.bottom, fallback),
        left: toCssUnit(offset.left, fallback),
    };
}

/**
 * Resolves the toaster position into horizontal and vertical components.
 */
export function splitPosition(position: UiToastPosition): UiToastAxisPosition {
    return {
        y: position.startsWith('top') ? 'top' : 'bottom',
        x: position.endsWith('left') ? 'left' : position.endsWith('right') ? 'right' : 'center',
    };
}

/**
 * Direction in which the stack grows.
 *
 * - `top-*` positions stack subsequent toasts downward.
 * - `bottom-*` positions stack subsequent toasts upward.
 */
export function getStackDirection(position: UiToastPosition): 1 | -1 {
    return position.startsWith('top') ? 1 : -1;
}

/**
 * Resolves the display duration for a new toast.
 */
export function resolveToastDuration(
    type: UiToastType,
    providedDuration: number | undefined,
    defaults: UiToasterConfig,
): number {
    if (type === 'loading') {
        return Number.POSITIVE_INFINITY;
    }

    if (typeof providedDuration === 'number') {
        return providedDuration;
    }

    return defaults.duration;
}

/**
 * Creates an empty map of toast groups by position.
 */
export function createEmptyGroups(): Record<UiToastPosition, UiToastRecord[]> {
    return {
        'top-left': [],
        'top-center': [],
        'top-right': [],
        'bottom-left': [],
        'bottom-center': [],
        'bottom-right': [],
    };
}

/**
 * Creates an empty map of measured heights.
 */
export function createEmptyHeights(): Record<UiToastPosition, Record<string, number>> {
    return {
        'top-left': {},
        'top-center': {},
        'top-right': {},
        'bottom-left': {},
        'bottom-center': {},
        'bottom-right': {},
    };
}

/**
 * Palettes use CSS variables so theme changes do not require recreating toasts. The cache holds at
 * most two modes per toast type. Frozen objects prevent individual toasts from mutating a shared
 * palette.
 */
const paletteCache = new Map<string, UiToastPalette>();

/** Returns a stable palette based on the same semantic colors as other components. */
export function getToastPalette(type: UiToastType, richColors: boolean): UiToastPalette {
    const key = `${type}:${richColors}`;
    const cached = paletteCache.get(key);
    if (cached) {
        return cached;
    }
    const status = type === 'success' || type === 'info' || type === 'warning' || type === 'error' ? type : null;
    const color = status ? `var(--${status})` : 'var(--muted-foreground)';
    const surface = richColors && status ? `var(--${status}-background)` : 'var(--popover)';
    const text = richColors && status ? `var(--${status}-foreground)` : 'var(--popover-foreground)';
    const border = richColors && status ? `var(--${status}-border)` : 'var(--border)';
    const palette: UiToastPalette = Object.freeze({
        background: surface,
        border,
        text,
        description: richColors && status ? text : 'var(--muted-foreground)',
        icon: color,
        actionBackground: 'var(--primary)',
        actionText: 'var(--primary-foreground)',
        cancelBackground: 'var(--secondary)',
        cancelText: 'var(--secondary-foreground)',
        closeBackground: surface,
        closeBorder: border,
        closeText: text,
        progress: `color-mix(in srgb, ${color} 30%, transparent)`,
    });
    paletteCache.set(key, palette);
    return palette;
}
