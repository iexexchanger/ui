import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import {
    UiAvatarComponent,
    UiAvatarFallbackComponent,
    UiAvatarImageComponent,
} from '@ui/components/avatar';
import type { CreateDesign } from '../create-design';
import { SampleSelectComponent } from './sample-select.component';

/**
 * Reuse each participant's photo across events. Timestamps are part of the sample data and need
 * no client timers.
 */
const events = [
    { actor: 'Emma', photo: 'emma', action: 'Updated the logo', age: '2m ago' },
    { actor: 'You', photo: 'noah', action: 'Shared a draft', age: '15m ago' },
    { actor: 'Liam', photo: 'liam', action: 'Left a comment', age: '1h ago' },
    { actor: 'You', photo: 'noah', action: 'Added a page', age: '3h ago' },
] as const;

/**
 * Displays a local activity feed. Switching between native and library controls or changing the
 * theme preserves the active filter.
 */
@Component({
    selector: 'iex-sample-activity',
    imports: [
        SampleSelectComponent,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiAvatarImageComponent,
    ],
    templateUrl: './sample-activity.component.html',
    styleUrl: './sample-activity.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SampleActivityComponent {
    readonly design = input.required<CreateDesign>();
    protected readonly filters = ['All', 'Mine'];
    protected readonly filter = signal('All');
    protected readonly visible = computed(() =>
        this.filter() === 'Mine' ? events.filter((event) => event.actor === 'You') : events,
    );
}
