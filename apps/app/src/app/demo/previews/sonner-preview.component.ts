import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiSonnerComponent, UiSonnerService } from '@ui/components/sonner';

/**
 * Uses a dedicated Sonner channel. Removing the preview clears only its notifications and
 * timers, leaving other hosts untouched.
 */
@Component({
    selector: 'iex-sonner-preview',
    imports: [UiButtonComponent, UiSonnerComponent],
    templateUrl: './sonner-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SonnerPreviewComponent {
    private readonly notifications = inject(UiSonnerService);

    /**
     * Clears the notifications owned by this preview.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.notifications.dismiss(undefined, 'preview-sonner'));
    }

    /**
     * Shows an accessible success notification for a simulated action.
     */
    protected show(): void {
        this.notifications.success('Event created', {
            toasterId: 'preview-sonner',
            description: 'Your event is ready to share.',
        });
    }
}
