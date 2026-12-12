import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiAvatarComponent,
    UiAvatarFallbackComponent,
    UiAvatarImageComponent,
    UiAvatarBadgeComponent,
} from '@ui/components/avatar';

/**
 * Shows local portraits at three sizes and derives initials from the person's name when a file
 * is missing. View Code uses the live template. The preview imports only the components it
 * renders.
 */
@Component({
    selector: 'iex-avatar-preview',
    imports: [
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiAvatarImageComponent,
        UiAvatarBadgeComponent,
    ],
    templateUrl: './avatar-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarPreviewComponent {}
