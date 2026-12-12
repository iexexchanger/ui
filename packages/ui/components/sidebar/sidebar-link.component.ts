import {
    ChangeDetectionStrategy,
    Component,
    Directive,
    ElementRef,
    HostAttributeToken,
    booleanAttribute,
    computed,
    contentChild,
    inject,
    input,
} from '@angular/core';
import { cn } from '../../utils/cn';
import { UiSidebarComponent } from './sidebar.component';

/**
 * Marks a decorative link icon. In compact mode the icon stays visible and the full label still
 * provides the accessible name.
 */
@Directive({
    selector: '[uiSidebarIcon]',
    host: { 'aria-hidden': 'true', class: 'shrink-0' },
})
export class UiSidebarIconDirective {}

/**
 * Preserves native links and buttons, including Angular Router and form behavior. Compact mode
 * displays an icon or short label. If neither is available, the original content stays visible.
 */
@Component({
    selector:
        'a[uiSidebarLink],button[uiSidebarLink],a[uiSidebarMenuButton],button[uiSidebarMenuButton],a[uiSidebarMenuSubButton],button[uiSidebarMenuSubButton]',
    template: `
        <ng-content select="[uiSidebarIcon]" />
        @if (abbreviated() && !icon()) {
            <span aria-hidden="true" class="truncate">{{ shortLabel() }}</span>
        }
        <span [class]="abbreviated() ? 'sr-only' : 'min-w-0 truncate'"><ng-content /></span>
    `,
    host: {
        'data-slot': 'sidebar-link',
        '[attr.data-sidebar]': 'nested ? "menu-sub-button" : "menu-button"',
        '[attr.data-size]': 'size()',
        '[attr.data-active]': 'selected()',
        '[class]': 'linkClass()',
        '[attr.title]': 'abbreviated() ? tooltip() : null',
        '[attr.aria-current]': 'selected() ? "page" : null',
        '[attr.type]': 'button ? type() : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSidebarLinkComponent {
    private readonly sidebar = inject(UiSidebarComponent);
    protected readonly nested =
        inject(new HostAttributeToken('uiSidebarMenuSubButton'), { optional: true }) !== null;
    protected readonly button =
        inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'BUTTON';
    protected readonly icon = contentChild(UiSidebarIconDirective);

    /**
     * Abbreviated label for compact mode when no `uiSidebarIcon` is present.
     */
    readonly shortLabel = input('', { alias: 'uiSidebarLink' });
    readonly active = input(false, { transform: booleanAttribute });
    readonly isActive = input(false, { transform: booleanAttribute });
    readonly type = input<'button' | 'submit' | 'reset'>('button');
    readonly variant = input<'default' | 'outline'>('default');
    readonly size = input<'sm' | 'default' | 'lg'>('default');
    readonly tooltip = input<string | null>(null);
    readonly className = input('', { alias: 'class' });

    protected readonly selected = computed(() => this.active() || this.isActive());
    protected readonly abbreviated = computed(
        () => this.sidebar.compact() && (!!this.icon() || !!this.shortLabel().trim()),
    );
    protected readonly linkClass = computed(() => {
        const compact = this.sidebar.compact();
        return cn(
            'peer/sidebar-link flex w-full min-w-0 items-center rounded-md text-start text-sm hover:bg-[var(--sidebar-accent,var(--accent))] hover:text-[color:var(--sidebar-accent-foreground,var(--accent-foreground))]',
            'focus-visible:ring-2 focus-visible:ring-[var(--sidebar-ring,var(--ring))] disabled:opacity-50 aria-disabled:opacity-50',
            compact ? 'mx-auto min-h-8 w-8 max-w-full justify-center px-1' : 'gap-2 px-2',
            !compact && (this.size() === 'sm' || this.nested) && 'min-h-7 text-xs',
            !compact && !this.nested && this.size() === 'default' && 'min-h-9',
            !compact && this.size() === 'lg' && 'min-h-12',
            this.variant() === 'outline' && 'border bg-background shadow-xs',
            this.selected() &&
                'bg-[var(--sidebar-accent,var(--accent))] font-medium text-[color:var(--sidebar-accent-foreground,var(--accent-foreground))]',
            this.className(),
        );
    });
}
