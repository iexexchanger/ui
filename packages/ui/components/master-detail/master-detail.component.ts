import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    computed,
    inject,
    input,
    model,
    viewChild,
} from '@angular/core';
import { UI_LAYOUT, uiContentWidth } from '../../core/behavior/layout';
import { UI_ADAPTIVE_CONTROLS } from '../../core/overlay/adaptive';

/**
 * Keep the list, scroll offset and detail editor mounted when a local column collapses.
 * The parent selects a record and controls whether the detail is open.
 */
@Component({
    selector: 'ui-master-detail',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { '[attr.data-compact]': 'compact() ? "" : null', '(keydown.escape)': 'escape($event)' },
    template: `
        <div
            #list
            class="list"
            (focusin)="remember($event)"
            [hidden]="compact() && detailOpen()"
            tabindex="-1"
        >
            <ng-content select="[uiMasterList]" />
        </div>
        <div #detail class="detail" [hidden]="compact() && !detailOpen()" tabindex="-1">
            @if (compact() && detailOpen()) {
                <button type="button" (click)="detailOpen.set(false)">{{ localizedBackLabel() }}</button>
            }
            <ng-content />
        </div>
    `,
    styles: `
        :host {
            display: grid;
            min-inline-size: 0;
            grid-template-columns: minmax(12rem, 32%) minmax(0, 1fr);
            gap: 1rem;
        }
        :host([data-compact]) {
            grid-template-columns: minmax(0, 1fr);
        }
        .list,
        .detail {
            min-width: 0;
            overflow: auto;
            max-block-size: var(--ui-pane-height, 75dvh);
            overscroll-behavior: contain;
            overflow-wrap: anywhere;
        }
        button {
            min-block-size: 44px;
            min-inline-size: 44px;
            color: var(--primary);
            padding: 0.5rem;
        }
    `,
})
export class UiMasterDetailComponent {
    private readonly width = uiContentWidth();
    private readonly profile = inject(UI_ADAPTIVE_CONTROLS, { optional: true });
    private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
    private readonly detail = viewChild.required<ElementRef<HTMLElement>>('detail');
    /** Local width below which one pane at a time is shown. */
    readonly breakpoint = input(inject(UI_LAYOUT).mobile ?? 640);
    /** Open the detail after selecting a record. Back requests false only in compact mode. */
    readonly detailOpen = model(false);
    /** Localized label for returning to the list. */
    readonly backLabel = input('Back');
    protected readonly localizedBackLabel = uiLabel(
        this.backLabel, 'ui.masterDetail.backLabel', 'Back', 'Назад',
    );
    protected readonly compact = computed(() => (this.width() ?? 0) < this.breakpoint());
    private origin: HTMLElement | null = null;

    /**
     * Move focus between panes only after a user-visible transition. Do not steal focus on
     * initial hydration. The back listener exists only while a compact detail is visible.
     */
    constructor() {
        let previous: boolean | undefined;
        afterRenderEffect((cleanup) => {
            const list = this.list().nativeElement;
            const detail = this.detail().nativeElement;
            const active = list.ownerDocument.activeElement;
            const compact = this.compact();
            const open = this.detailOpen();
            if (active instanceof HTMLElement && list.contains(active)) this.origin = active;
            if (compact && previous !== undefined) {
                if (open && (!previous || list.contains(active)))
                    detail.focus({ preventScroll: true });
                if (!open && (previous || detail.contains(active))) {
                    const target = this.origin && list.contains(this.origin) ? this.origin : list;
                    target.focus({ preventScroll: true });
                }
            }
            previous = open;
            if (compact && open && this.profile?.options.listenBack) {
                cleanup(
                    this.profile.options.listenBack(() => {
                        if (!this.detailOpen() || !detail.isConnected) return false;
                        this.detailOpen.set(false);
                        return true;
                    }),
                );
            }
        });
    }
    /**
     * Record the originating control before hiding its pane can blur it.
     */
    protected remember(event: FocusEvent): void {
        if (event.target instanceof HTMLElement) this.origin = event.target;
    }
    /**
     * Leave IME, native editing and previously handled events with their owners.
     */
    protected escape(event: Event): void {
        if (
            !(event instanceof KeyboardEvent) ||
            event.isComposing ||
            event.defaultPrevented ||
            !this.compact() ||
            !this.detailOpen()
        )
            return;
        if (
            event.target instanceof Element &&
            event.target.closest('input,select,textarea,[contenteditable]')
        )
            return;
        this.detailOpen.set(false);
        event.preventDefault();
    }
}
