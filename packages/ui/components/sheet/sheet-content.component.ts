import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import { UiDrawerContentComponent } from '../drawer';
import type { UiDrawerFocusTarget } from '../drawer';
import { cn } from '../../utils';
import { UiSheetComponent } from './sheet.component';
import type { UiSheetSide } from './sheet.types';

/**
 * Configures Drawer Content as a panel against a screen edge.
 *
 * Drawer owns the portal, focus trapping and restoration, Escape, outside presses, theming, and
 * cleanup. Sheet reuses that overlay controller. Provide one content component per root. Projected
 * parts share its injection context. The accessible name belongs to the Drawer dialog.
 */
@Component({
    selector: 'ui-sheet-content',
    imports: [UiDrawerContentComponent],
    template: `
        <ui-drawer-content
            [class]="panelClass()"
            [overlayClass]="overlayClass()"
            [aria-label]="ariaLabel()"
            [showCloseButton]="showCloseButton()"
            [showHandle]="false"
            [swipeToClose]="false"
            [closeOnOutsideClick]="closeOnOutsideClick()"
            [closeOnEscape]="closeOnEscape()"
            [lockBodyScroll]="lockBodyScroll()"
            [scrollable]="scrollable()"
            [initialFocus]="initialFocus()"
            [finalFocus]="finalFocus()"
            [keepMounted]="keepMounted()"
            [panelWidth]="width()"
            [panelHeight]="height()"
            [panelMaxHeight]="maxHeight()"
        >
            <ng-content />
        </ui-drawer-content>
    `,
    host: {
        'data-slot': 'sheet-content-host',
        style: 'display: contents',
        '[attr.aria-label]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSheetContentComponent {
    private readonly sheet = inject(UiSheetComponent);

    /**
     * Physical edge of the screen. Omit to inherit the side from the root.
     */
    readonly side = input<UiSheetSide | null>(null);
    readonly className = input<string>('', { alias: 'class' });
    readonly overlayClass = input('');
    /**
     * Names the panel when no Sheet title is present. Omitted by default.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly showCloseButton = input(true, { transform: booleanAttribute });
    readonly closeOnOutsideClick = input(true, { transform: booleanAttribute });
    readonly closeOnEscape = input(true, { transform: booleanAttribute });
    readonly lockBodyScroll = input(true, { transform: booleanAttribute });
    /**
     * Scrolls the entire sheet by default, including the header and footer. Set to false for
     * a dedicated inner scroll region.
     */
    readonly scrollable = input(true, { transform: booleanAttribute });
    /**
     * Focuses the first available control on open. Set `false` to leave focus in place, or provide
     * an element or callback to choose a target.
     */
    readonly initialFocus = input<UiDrawerFocusTarget | undefined>(true);
    /**
     * Sets the focus restoration target. Defaults to the root trigger.
     */
    readonly finalFocus = input<UiDrawerFocusTarget | undefined>(undefined);
    readonly keepMounted = input(false, { transform: booleanAttribute });
    /**
     * Width in valid CSS units. `null` keeps the default Drawer width.
     */
    readonly width = input<string | null>(null);
    /**
     * Height in valid CSS units. `null` lets the content determine its height.
     */
    readonly height = input<string | null>(null);
    /**
     * Limits height to the visible browser area, including dynamic viewport changes.
     */
    readonly maxHeight = input<string | null>('100dvh');
    protected readonly panelClass = computed(() =>
        cn(
            'ui-sheet-content flex-col rounded-none border-border bg-background text-foreground shadow-lg',
            this.className(),
        ),
    );

    /**
     * Connects the side input to the shared root and releases the binding on destruction.
     */
    constructor() {
        inject(DestroyRef).onDestroy(this.sheet.registerContentSide(this.side));
    }
}
