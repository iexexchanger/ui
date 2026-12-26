import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    afterRenderEffect,
    inject,
    input,
    output,
    signal,
    DOCUMENT,
} from '@angular/core';

/**
 * Reports the browser's network hint. A connection event does not certify API availability.
 * Network retries always follow a user action and remain the application's responsibility.
 */
@Component({
    selector: 'ui-connectivity-banner,ui-offline-indicator',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div role="status" [attr.data-connectivity]="online()">
            @if (online() === false) {
                <span>{{ localizedOfflineLabel() }}</span>
                <button type="button" (click)="retry.emit()">{{ localizedRetryLabel() }}</button>
            } @else if (online() === true && (recovered() || showOnline())) {
                <span>{{ localizedOnlineLabel() }}</span>
            }
        </div>
    `,
    styles: `
        div:not(:empty) {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 0.75rem;
            background: var(--muted);
            padding: 0.5rem 0.75rem;
            border-radius: var(--radius);
            overflow-wrap: anywhere;
        }
        button {
            min-height: 44px;
            text-decoration: underline;
        }
    `,
})
export class UiConnectivityBannerComponent {
    /** Show the initial connected state as well as recovery. */
    readonly showOnline = input(false);
    /** Message when the browser reports a loss of connectivity. */
    readonly offlineLabel = input('Offline');
    protected readonly localizedOfflineLabel = uiLabel(
        this.offlineLabel, 'ui.connectivityBanner.offlineLabel', 'Offline', 'Нет подключения',
    );
    /** Message after a connection event. */
    readonly onlineLabel = input('Connected');
    protected readonly localizedOnlineLabel = uiLabel(
        this.onlineLabel, 'ui.connectivityBanner.onlineLabel', 'Connected', 'Подключено',
    );
    /** Label for an explicit retry. */
    readonly retryLabel = input('Try again');
    protected readonly localizedRetryLabel = uiLabel(
        this.retryLabel, 'ui.connectivityBanner.retryLabel', 'Try again', 'Повторить',
    );
    /** Hosts choose which operation, if any, may be attempted again. */
    readonly retry = output<void>();
    /** Notify changes after the initial reading. */
    readonly changed = output<boolean>();
    protected readonly online = signal<boolean | null>(null);
    protected readonly recovered = signal(false);
    private readonly document = inject(DOCUMENT);
    /**
     * Release the status timeout and both window listeners when the view is destroyed.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const view = this.document.defaultView;
            if (!view) return;
            this.online.set(view.navigator.onLine);
            let timer = 0;
            /**
             * Announce a single transition and clear stale recovery text on subsequent losses.
             */
            const update = (): void => {
                const next = view.navigator.onLine;
                if (next === this.online()) return;
                view.clearTimeout(timer);
                this.online.set(next);
                this.recovered.set(next);
                if (next) timer = view.setTimeout(() => this.recovered.set(false), 4000);
                this.changed.emit(next);
            };
            view.addEventListener('online', update);
            view.addEventListener('offline', update);
            cleanup(() => {
                view.clearTimeout(timer);
                view.removeEventListener('online', update);
                view.removeEventListener('offline', update);
            });
        });
    }
}

export { UiConnectivityBannerComponent as UiOfflineIndicatorComponent };
