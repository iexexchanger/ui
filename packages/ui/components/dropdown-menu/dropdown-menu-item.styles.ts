import { cn } from '../../utils';
import type { UiDropdownMenuItemVariant } from './dropdown-menu.types';

/**
 * Styling options shared by all menu item variants.
 */
interface UiDropdownMenuItemStyle {
    readonly variant: UiDropdownMenuItemVariant;
    readonly inset: boolean;
    readonly indicator?: boolean;
    readonly className: string;
}

/**
 * Provides consistent dimensions, state styles, and optical icon sizing.
 *
 * Place selection indicators at the inline end. `inset` reserves leading space to align with
 * neighboring icons. Preserve explicit SVG sizes. Destructive text uses a dedicated foreground
 * for contrast against highlighted backgrounds. Older themes fall back to `destructive`.
 *
 * @param options Color variant, icon spacing, and selection indicator options.
 * @returns Menu item classes with caller styles taking precedence.
 */
export function dropdownMenuItemClass(options: UiDropdownMenuItemStyle): string {
    return cn(
        'group/dropdown-menu-item relative flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-start text-sm outline-none select-none',
        '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4!',
        '[&_ui-icon]:inline-flex [&_ui-icon]:shrink-0 [&_ui-icon]:items-center [&_ui-icon]:justify-center [&_ui-icon]:leading-none',
        '[&_ui-icon_svg[data-provider=fontawesome]:not([class*=size-])]:size-3.5!',
        'data-[highlighted=true]:bg-accent data-[highlighted=true]:text-accent-foreground data-[state=open]:bg-accent',
        'data-disabled:pointer-events-none data-disabled:opacity-50',
        options.indicator && 'pe-8',
        options.inset && 'ps-7',
        options.variant === 'destructive' &&
            'text-[color:var(--error-foreground,var(--destructive))] data-[highlighted=true]:bg-destructive/10 data-[highlighted=true]:text-[color:var(--error-foreground,var(--destructive))] dark:data-[highlighted=true]:bg-destructive/20',
        options.className,
    );
}
