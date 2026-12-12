import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiSonnerComponent, UiSonnerService } from '@ui/components/sonner';

/**
 * Demonstrates a dedicated Sonner channel and the transition from a pending promise to its
 * result. The channel stays independent of preview and site notifications.
 */
@Component({
    selector: 'iex-sonner-examples',
    imports: [UiButtonComponent, UiSonnerComponent],
    template: `
        <div class="flex w-full flex-wrap gap-2">
            <button uiButton variant="outline" (click)="success()">Success</button>
            <button uiButton variant="outline" (click)="promise()">Promise</button>
            <button uiButton variant="outline" (click)="clear()">Dismiss channel</button>
            <ui-sonner id="example-sonner" richColors closeButton position="bottom-right" />
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SonnerExamplesComponent {
    private readonly notifications = inject(UiSonnerService);

    /**
     * Clears only this example's notifications when the user leaves the page.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.clear());
    }

    /**
     * Sends a notification to the example's own host with the appropriate status.
     */
    protected success(): void {
        this.notifications.success('Changes saved', {
            toasterId: 'example-sonner',
            description: 'Your profile is up to date.',
        });
    }

    /**
     * Tracks a local operation in a single card without a network request.
     */
    protected async promise(): Promise<void> {
        await this.notifications.promise(
            Promise.resolve('Profile saved'),
            {
                loading: 'Saving profile…',
                success: (result: string): string => result,
                error: 'Unable to save profile',
            },
            { toasterId: 'example-sonner' },
        );
    }

    /**
     * Closes the local channel while preserving notifications from other examples.
     */
    protected clear(): void {
        this.notifications.dismiss(undefined, 'example-sonner');
    }
}
