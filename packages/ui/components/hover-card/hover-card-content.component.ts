import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    effect,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, TemplateRef } from '@angular/core';
import { cn } from '../../utils';
import { UiAnchoredOverlay, UI_ANCHORED_OVERLAY_STYLES } from '../../core/overlay/anchored-overlay';
import { excludeOverlayTabStops } from '../../utils/focus';
import { UiHoverCardComponent } from './hover-card.component';
import type { UiHoverCardAlign, UiHoverCardSide } from './hover-card.types';

/**
 * Displays a supplementary preview beside the active link.
 *
 * The panel adds no tab stops and stays hidden from screen readers. Keep essential information
 * available through the link itself. Users can select text with the mouse. The portal stays
 * mounted through the short exit animation.
 */
@Component({
    selector: 'ui-hover-card-content',
    template: `
        <ng-template #contentTemplate>
            <div
                [id]="card.getContentId()"
                [class]="contentClass()"
                data-slot="hover-card-content"
                data-ui-hover-card-overlay="true"
                aria-hidden="true"
                [attr.data-state]="card.isOpen() ? 'open' : 'closed'"
                [attr.data-side]="floating.placedSide()"
                [attr.dir]="floating.direction()"
                [attr.inert]="card.isOpen() ? null : ''"
                (pointerenter)="card.onContentPointerEnter()"
                (pointerleave)="card.onContentPointerLeave($event)"
                (pointerdown)="onPointerDown($event)"
            >
                <ng-content />
            </div>
        </ng-template>
    `,
    styles: [UI_ANCHORED_OVERLAY_STYLES],
    host: { 'data-slot': 'hover-card-content-host' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiHoverCardContentComponent implements AfterViewInit {
    protected readonly card = inject(UiHoverCardComponent);
    protected readonly floating = new UiAnchoredOverlay();
    private readonly destroyRef = inject(DestroyRef);
    private readonly template = viewChild.required<TemplateRef<unknown>>('contentTemplate');
    private readonly ready = signal(false);
    private stopSelection: (() => void) | null = null;
    private stopTabStops: (() => void) | null = null;

    /**
     * Placement relative to the link. Logical sides adapt to RTL automatically.
     */
    readonly side = input<UiHoverCardSide>('bottom');
    readonly align = input<UiHoverCardAlign>('center');
    readonly sideOffset = input(4);
    readonly alignOffset = input(4);
    readonly collisionPadding = input(8);
    readonly className = input<string>('', { alias: 'class' });

    protected readonly contentClass = computed(() =>
        cn(
            'ui-anchored-overlay ui-hover-card-content z-50 w-64 rounded-lg bg-popover p-2.5 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none',
            '[--radix-hover-card-trigger-width:var(--anchor-width)]',
            '[--radix-hover-card-content-available-height:var(--available-height)]',
            '[--radix-hover-card-content-transform-origin:var(--transform-origin)]',
            this.className(),
        ),
    );

    /**
     * Connects signal inputs to the portal and registers teardown callbacks.
     */
    constructor() {
        effect(() => {
            if (!this.ready()) {
                return;
            }
            this.floating.synchronize({
                open: this.card.isOpen(),
                anchor: this.card.getTriggerElement(),
                template: this.template(),
                side: this.side(),
                align: this.align(),
                sideOffset: this.sideOffset(),
                alignOffset: this.alignOffset(),
                collisionPadding: this.collisionPadding(),
                onOpen: (panel) => {
                    this.stopTabStops = excludeOverlayTabStops(panel);
                },
                onPanelChange: (panel) => {
                    this.card.registerPanel(panel);
                    if (!panel) {
                        this.stopSelection?.();
                        this.stopSelection = null;
                        this.stopTabStops?.();
                        this.stopTabStops = null;
                    }
                },
                onOutside: (event) => {
                    if (this.card.shouldCloseFromOutsidePointer(event)) {
                        this.card.forceClose();
                    }
                },
                onKeydown: (event) => {
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        this.card.forceClose();
                    }
                },
                onDetach: () => this.card.forceClose(),
            });
        });
        this.destroyRef.onDestroy(() => {
            this.stopSelection?.();
            this.stopTabStops?.();
        });
    }

    /**
     * Allows portal creation once the Angular view contains the template.
     */
    ngAfterViewInit(): void {
        this.ready.set(true);
    }

    /**
     * Keeps the panel open during mouse selection, even outside its bounds. Removes the listener
     * on release, dismissal, or destruction.
     */
    protected onPointerDown(event: PointerEvent): void {
        if (event.button !== 0 || event.pointerType !== 'mouse') {
            return;
        }
        const panel = this.floating.getPanel();
        if (!panel) {
            return;
        }
        this.stopSelection?.();
        this.card.setSelectingText(true);
        const documentRef = panel.ownerDocument;
        const release = (): void => {
            this.stopSelection?.();
            this.stopSelection = null;
            this.card.setSelectingText(false);
        };
        documentRef.addEventListener('pointerup', release, { once: true });
        documentRef.addEventListener('pointercancel', release, { once: true });
        this.stopSelection = () => {
            documentRef.removeEventListener('pointerup', release);
            documentRef.removeEventListener('pointercancel', release);
        };
    }
}
