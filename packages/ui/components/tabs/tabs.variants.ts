import { cn } from '../../utils';
import type { UiTabsListVariant } from './tabs.types';

/**
 * Options for the shared tab list style factory, also available for manual composition.
 */
export interface UiTabsListVariantsOptions {
    readonly variant?: UiTabsListVariant;
    readonly className?: string | null;
}

/**
 * Returns Base Nova list styles with a 32 px height and 3 px padding. The `line` variant
 * preserves button dimensions while removing the list background and corner radius.
 */
export function tabsListVariants(options: UiTabsListVariantsOptions = {}): string {
    return cn(
        'group/tabs-list inline-flex w-fit max-w-full shrink-0 items-center justify-center rounded-lg p-[3px] text-muted-foreground',
        options.variant === 'line' ? 'gap-1 rounded-none bg-transparent' : 'bg-muted',
        options.className,
    );
}
