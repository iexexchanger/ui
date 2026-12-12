import {
    ChangeDetectionStrategy,
    Component,
    Directive,
    booleanAttribute,
    input,
} from '@angular/core';

/**
 * Pins the header above the scrolling region. Use it for an organization switcher, search field,
 * or extra menu item.
 */
@Directive({
    selector: '[uiSidebarHeader]',
    host: {
        'data-sidebar': 'header',
        'data-slot': 'sidebar-header',
        class: 'flex shrink-0 flex-col gap-2',
    },
})
export class UiSidebarHeaderDirective {}

/**
 * Keeps profile actions and help at the bottom of the sidebar during scrolling.
 */
@Directive({
    selector: '[uiSidebarFooter]',
    host: {
        'data-sidebar': 'footer',
        'data-slot': 'sidebar-footer',
        class: 'mt-auto flex shrink-0 flex-col gap-2',
    },
})
export class UiSidebarFooterDirective {}

/**
 * Constrains a long menu to the space between header and footer. In compact mode, the vertical
 * icon list can scroll without clipping.
 */
@Directive({
    selector: '[uiSidebarContent]',
    host: {
        'data-sidebar': 'content',
        'data-slot': 'sidebar-content',
        class: 'flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-0.5 py-1',
    },
})
export class UiSidebarContentDirective {}

/**
 * Separates adjacent sections with a native horizontal rule.
 */
@Directive({
    selector: 'hr[uiSidebarSeparator]',
    host: {
        'data-sidebar': 'separator',
        'data-slot': 'sidebar-separator',
        class: 'my-1 shrink-0 border-[color:var(--sidebar-border,var(--border))]',
    },
})
export class UiSidebarSeparatorDirective {}

/**
 * Styles the filter input while preserving its form, value, and handlers. Icon mode hides search
 * along with the full labels.
 */
@Directive({
    selector: 'input[uiSidebarInput]',
    host: {
        'data-sidebar': 'input',
        'data-slot': 'sidebar-input',
        class: 'h-8 w-full min-w-0 rounded-md border bg-background px-2 text-sm shadow-none focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]/sidebar:hidden',
    },
})
export class UiSidebarInputDirective {}

/**
 * Groups a heading, an action, and custom nested navigation. Omits `role="menu"`, which would
 * require different keyboard behavior.
 */
@Directive({
    selector: '[uiSidebarGroup]',
    host: {
        'data-sidebar': 'group',
        'data-slot': 'sidebar-group',
        class: 'relative flex w-full min-w-0 flex-col gap-1',
    },
})
export class UiSidebarGroupDirective {}

/**
 * Keeps the group heading available to screen readers when collapsed.
 */
@Directive({
    selector: '[uiSidebarGroupLabel]',
    host: {
        'data-sidebar': 'group-label',
        'data-slot': 'sidebar-group-label',
        class: 'flex min-h-7 items-center px-2 text-xs font-medium text-muted-foreground group-data-[collapsible=icon]/sidebar:sr-only',
    },
})
export class UiSidebarGroupLabelDirective {}

/**
 * Places an independent action button at the end of the heading row. Callers must supply an
 * accessible name for icon-only buttons.
 */
@Directive({
    selector: 'button[uiSidebarGroupAction]',
    host: {
        'data-sidebar': 'group-action',
        'data-slot': 'sidebar-group-action',
        type: 'button',
        class: 'absolute end-0 top-0 inline-flex size-7 items-center justify-center rounded-md hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]/sidebar:hidden',
    },
})
export class UiSidebarGroupActionDirective {}

/**
 * Separates group content from the persistent heading. The caller controls expansion, for example
 * with `hidden`.
 */
@Directive({
    selector: '[uiSidebarGroupContent]',
    host: {
        'data-sidebar': 'group-content',
        'data-slot': 'sidebar-group-content',
        class: 'w-full min-w-0 text-sm',
    },
})
export class UiSidebarGroupContentDirective {}

/**
 * Preserves the navigation list's semantics and DOM order.
 */
@Directive({
    selector: 'ul[uiSidebarMenu]',
    host: {
        'data-sidebar': 'menu',
        'data-slot': 'sidebar-menu',
        class: 'flex w-full min-w-0 list-none flex-col gap-1',
    },
})
export class UiSidebarMenuDirective {}

/**
 * Defines a single item row. Reserves space for adjacent actions and counts at the inline end so
 * buttons can sit outside the link.
 */
@Directive({
    selector: 'li[uiSidebarMenuItem]',
    host: {
        'data-sidebar': 'menu-item',
        'data-slot': 'sidebar-menu-item',
        class: 'group/sidebar-item relative min-w-0 [&:has(>[data-sidebar=menu-action])>[data-sidebar=menu-button]]:pe-9 [&:has(>[data-sidebar=menu-badge])>[data-sidebar=menu-button]]:pe-9 group-data-[collapsible=icon]/sidebar:[&>[data-sidebar=menu-button]]:pe-1',
    },
})
export class UiSidebarMenuItemDirective {}

/**
 * Adds a separate item action. With `showOnHover`, the button remains visible for keyboard users
 * and on devices without a precise pointer.
 */
@Directive({
    selector: 'button[uiSidebarMenuAction]',
    host: {
        'data-sidebar': 'menu-action',
        'data-slot': 'sidebar-menu-action',
        type: 'button',
        class: 'absolute end-1 top-1 inline-flex size-7 items-center justify-center rounded-md hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]/sidebar:hidden',
        '[class]':
            'showOnHover() ? "pointer-fine:opacity-0 group-hover/sidebar-item:opacity-100 group-focus-within/sidebar-item:opacity-100" : ""',
    },
})
export class UiSidebarMenuActionDirective {
    readonly showOnHover = input(false, { transform: booleanAttribute });
}

/**
 * Shows an item count without covering the item's hit area.
 */
@Directive({
    selector: '[uiSidebarMenuBadge]',
    host: {
        'data-sidebar': 'menu-badge',
        'data-slot': 'sidebar-menu-badge',
        class: 'pointer-events-none absolute end-2 top-2 min-w-5 rounded-md text-center text-xs leading-5 font-medium tabular-nums group-data-[collapsible=icon]/sidebar:hidden',
    },
})
export class UiSidebarMenuBadgeDirective {}

/**
 * Indents nested links along a logical edge and draws a guide line. Compact mode removes the
 * hidden branch from the tab order.
 */
@Directive({
    selector: 'ul[uiSidebarMenuSub]',
    host: {
        'data-sidebar': 'menu-sub',
        'data-slot': 'sidebar-menu-sub',
        class: 'ms-4 mt-1 flex min-w-0 list-none flex-col gap-1 border-s ps-2 group-data-[collapsible=icon]/sidebar:hidden',
    },
})
export class UiSidebarMenuSubDirective {}

/**
 * Accommodates long labels in narrow groups of nested links.
 */
@Directive({
    selector: 'li[uiSidebarMenuSubItem]',
    host: {
        'data-sidebar': 'menu-sub-item',
        'data-slot': 'sidebar-menu-sub-item',
        class: 'relative min-w-0',
    },
})
export class UiSidebarMenuSubItemDirective {}

/**
 * Reserves a menu row while loading without adding tab stops. Fixed width keeps SSR and hydration
 * consistent. Reduced motion disables pulsing.
 */
@Component({
    selector: 'ui-sidebar-menu-skeleton',
    template: `
        @if (showIcon()) {
            <span data-sidebar="menu-skeleton-icon" class="size-4 shrink-0 rounded bg-muted"></span>
        }
        <span
            data-sidebar="menu-skeleton-text"
            class="h-3 w-2/3 rounded bg-muted group-data-[collapsible=icon]/sidebar:hidden"
        ></span>
    `,
    host: {
        'data-sidebar': 'menu-skeleton',
        'data-slot': 'sidebar-menu-skeleton',
        'aria-hidden': 'true',
        class: 'flex h-9 items-center gap-2 px-2 motion-safe:animate-pulse',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSidebarMenuSkeletonComponent {
    readonly showIcon = input(false, { transform: booleanAttribute });
}
