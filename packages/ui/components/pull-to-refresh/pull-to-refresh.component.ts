import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    inject,
    input,
    output,
    signal,
} from '@angular/core';

/**
 * A bounded, explicitly owned scroll region. At its top edge an intentional downward pull
 * requests fresh content. The host controls loading, network policy and retry.
 */
@Component({
    selector: 'ui-pull-to-refresh',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(touchstart)': 'start($event)',
        '(touchmove)': 'move($event)',
        '(touchend)': 'finish()',
        '(touchcancel)': 'cancel()',
        '[attr.aria-busy]': 'loading()',
    },
    template: `
        <button type="button" [disabled]="loading()" (click)="request()">
            {{ loading() ? localizedLoadingLabel() : localizedLabel() }}
        </button>
        @if (distance()) {
            <progress [attr.aria-label]="localizedLabel()" max="72" [value]="distance()"></progress>
        }
        <ng-content />
    `,
    styles: `
        :host {
            display: block;
            overflow: auto;
            max-block-size: var(--ui-scroll-height, 60dvh);
            overscroll-behavior-y: contain;
            min-width: 0;
        }
        button {
            min-block-size: 44px;
            padding: 0.5rem 0.75rem;
            color: var(--primary);
            overflow-wrap: anywhere;
        }
        progress {
            max-inline-size: 100%;
        }
    `,
})
export class UiPullToRefreshComponent {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private origin: Touch | null = null;
    /** While pending, further pulls and manual refreshes are ignored. */
    readonly loading = input(false);
    /** Label of the non-gesture alternative. */
    readonly label = input('Refresh');
    protected readonly localizedLabel = uiLabel(
        this.label, 'ui.pullToRefresh.label', 'Refresh', 'Обновить',
    );
    /** Status displayed until the host completes the request. */
    readonly loadingLabel = input('Refreshing…');
    protected readonly localizedLoadingLabel = uiLabel(
        this.loadingLabel, 'ui.pullToRefresh.loadingLabel', 'Refreshing…', 'Обновление…',
    );
    /** One request per completed pull or button activation. */
    readonly refresh = output<void>();
    protected readonly distance = signal(0);
    /**
     * Start only at this region's top edge, outside editable fields and nested controls.
     */
    protected start(event: TouchEvent): void {
        this.cancel();
        if (event.touches.length !== 1 || this.loading() || this.element.scrollTop > 0) return;
        if (
            event.target instanceof Element &&
            event.target.closest('button,a,input,select,textarea,[contenteditable],[role=slider]')
        )
            return;
        this.origin = event.touches.item(0);
    }
    /**
     * Discard sideways, upward and multi-touch gestures without canceling browser events.
     */
    protected move(event: TouchEvent): void {
        const point = event.touches.item(0);
        if (
            !this.origin ||
            !point ||
            event.touches.length !== 1 ||
            point.identifier !== this.origin.identifier ||
            this.element.scrollTop > 0
        ) {
            this.cancel();
            return;
        }
        const dy = point.clientY - this.origin.clientY;
        if (dy < 0 || Math.abs(point.clientX - this.origin.clientX) > dy) {
            this.cancel();
            return;
        }
        this.distance.set(Math.min(72, dy));
    }
    /**
     * Wait for release so reversing a gesture can cancel it.
     */
    protected finish(): void {
        const ready = this.distance() >= 72;
        this.cancel();
        if (ready) this.request();
    }
    /**
     * Remove the transient indicator when interrupted.
     */
    protected cancel(): void {
        this.origin = null;
        this.distance.set(0);
    }
    /**
     * Leave the existing content visible throughout a refresh.
     */
    protected request(): void {
        if (!this.loading()) this.refresh.emit();
    }
}

/**
 * Return to the beginning of a supplied scroll region or the current document.
 */
@Component({
    selector: 'ui-scroll-to-top',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <button type="button" (click)="top()">{{ localizedLabel() }}</button>
    `,
    styles: 'button{min-block-size:44px;padding:.5rem;color:var(--primary)}',
})
export class UiScrollToTopComponent {
    /** The optional independent scroll container. */
    readonly target = input<HTMLElement>();
    /** Visible and accessible command. */
    readonly label = input('Back to top');
    protected readonly localizedLabel = uiLabel(
        this.label, 'ui.scrollToTop.label', 'Back to top', 'Наверх',
    );
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    /**
     * An immediate scroll also suits users who prefer reduced motion.
     */
    protected top(): void {
        const region = this.target() ?? this.element.ownerDocument.scrollingElement;
        if (region) region.scrollTop = 0;
    }
}
