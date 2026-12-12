import { ChangeDetectionStrategy, Component, isDevMode } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** A standalone app tests the public components independently of the demo. */
@Component({
    selector: 'verification-root',
    imports: [RouterOutlet],
    template: '<router-outlet />',
    host: { '[attr.data-verification-build]': 'buildMode' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerificationAppComponent {
    // The Angular build reports its own mode. This catches development fixtures mislabeled as
    // production even when the runner overrides its environment.
    protected readonly buildMode = isDevMode() ? 'development' : 'production';
}
