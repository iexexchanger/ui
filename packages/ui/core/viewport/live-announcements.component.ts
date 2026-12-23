import {
    ChangeDetectionStrategy,
    Component,
    afterRenderEffect,
    input,
    signal,
    untracked,
} from '@angular/core';

/**
 * Announces updates in a pair of persistent live regions. The initial value provides the baseline
 * for hydration and a rapid series of status updates produces only the latest message. Use one
 * instance per independent stream, mounted before its first user-driven change.
 */
@Component({
    selector: 'ui-live-announcements',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <span role="status" aria-atomic="true">{{ status() }}</span>
        <span role="alert" aria-atomic="true">{{ alert() }}</span>
    `,
    styles: `
        :host {
            position: absolute;
            inline-size: 1px;
            block-size: 1px;
            clip-path: inset(50%);
            white-space: nowrap;
            overflow: hidden;
        }
    `,
})
export class UiLiveAnnouncementsComponent {
    /**
     * The latest status, or an empty string to cancel and clear both regions.
     */
    readonly message = input('');
    /**
     * Routine updates debounce for 250 ms by default. Urgent updates bypass this delay.
     * Changing the delay affects future messages only.
     */
    readonly delay = input(250);
    /**
     * Use assertive only for errors requiring immediate action. Defaults to polite.
     */
    readonly priority = input<'polite' | 'assertive'>('polite');

    protected readonly status = signal('');
    protected readonly alert = signal('');

    /**
     * Waits for the live regions to mount before making any client-side announcements. A new
     * message cancels pending speech requests, including a superseded routine status during
     * an urgent error. Destroying this component also clears the timer.
     */
    constructor() {
        let initial = true;
        afterRenderEffect((cleanup) => {
            const text = this.message();
            const mode = this.priority();
            if (initial) {
                initial = false;
                return;
            }
            if (!text || mode === 'assertive') {
                this.status.set('');
                this.alert.set(text);
                return;
            }
            this.alert.set('');
            const delay = untracked(this.delay);
            const timer = setTimeout(
                () => this.status.set(text),
                Number.isFinite(delay) ? Math.max(0, delay) : 250,
            );
            cleanup(() => clearTimeout(timer));
        });
    }
}
