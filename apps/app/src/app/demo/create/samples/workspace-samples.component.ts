import {
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    input,
    signal,
    viewChildren,
    type WritableSignal,
} from '@angular/core';
import { CalendarDate } from '@internationalized/date';
import {
    UiAvatarComponent,
    UiAvatarFallbackComponent,
    UiAvatarImageComponent,
} from '@ui/components/avatar';
import { UiButtonComponent } from '@ui/components/button';
import { UiCalendarComponent, type UiCalendarSelection } from '@ui/components/calendar';
import { UiCardComponent } from '@ui/components/card';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiProgressComponent } from '@ui/components/progress';
import { UiSwitchComponent } from '@ui/components/switch';
import type { CreateDesign } from '../create-design';
import { SampleAccessComponent } from './sample-access.component';
import { SampleActivityComponent } from './sample-activity.component';
import { SampleAnalyticsComponent } from './sample-analytics.component';
import { SampleChatComponent } from './sample-chat.component';
import { SampleIconComponent } from './sample-icon.component';
import { SampleNotesComponent } from './sample-notes.component';
import { SampleScheduleComponent } from './sample-schedule.component';
import { SampleSelectComponent } from './sample-select.component';
import { SampleStorageComponent } from './sample-storage.component';

const sections = [
    { name: 'All files', icon: 'folder' },
    { name: 'Starred', icon: 'star' },
    { name: 'Shared', icon: 'people' },
] as const;

/**
 * Combines the workspace examples in the dashboard. Each instance owns its signals so users can
 * change roles, filter documents, and adjust the theme without recreating cards or sharing data
 * across SSR requests.
 */
@Component({
    selector: 'iex-workspace-samples',
    imports: [
        SampleAccessComponent,
        SampleActivityComponent,
        SampleAnalyticsComponent,
        SampleChatComponent,
        SampleIconComponent,
        SampleNotesComponent,
        SampleScheduleComponent,
        SampleSelectComponent,
        SampleStorageComponent,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiAvatarImageComponent,
        UiButtonComponent,
        UiCalendarComponent,
        UiCardComponent,
        UiCheckboxComponent,
        UiProgressComponent,
        UiSwitchComponent,
    ],
    templateUrl: './workspace-samples.component.html',
    styleUrls: ['./sample-board.css', './workspace-samples.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceSamplesComponent {
    readonly design = input.required<CreateDesign>();

    private readonly filters = viewChildren<unknown, ElementRef<HTMLButtonElement>>('filter', {
        read: ElementRef,
    });
    protected readonly sections = sections;
    protected readonly section = signal<(typeof sections)[number]['name']>('All files');
    protected readonly files = [
        { name: 'Design system', size: '2.4 MB', shared: true, starred: signal(true) },
        { name: 'Brand guidelines', size: '3.6 MB', shared: true, starred: signal(false) },
        { name: 'Product roadmap', size: '826 KB', shared: false, starred: signal(false) },
    ];
    protected readonly documents = computed(() => {
        switch (this.section()) {
            case 'Starred':
                return this.files.filter((file) => file.starred());
            case 'Shared':
                return this.files.filter((file) => file.shared);
            default:
                return this.files;
        }
    });

    protected readonly tasks = [
        { name: 'Plan milestones', done: signal(true) },
        { name: 'Design landing page', done: signal(true) },
        { name: 'Review content', done: signal(false) },
        { name: 'Publish website', done: signal(false) },
    ];
    protected readonly completed = computed(() => this.tasks.filter((task) => task.done()).length);
    protected readonly roles = ['Admin', 'Editor', 'Viewer'];
    protected readonly members = [
        { name: 'Emma Wilson', photo: 'emma', role: signal('Admin') },
        { name: 'Liam Brooks', photo: 'liam', role: signal('Editor') },
        { name: 'Olivia Reed', photo: 'olivia', role: signal('Editor') },
        { name: 'Noah Parker', photo: 'noah', role: signal('Viewer') },
    ];
    protected readonly preferences = [
        { name: 'Direct messages', icon: 'message', enabled: signal(true) },
        { name: 'Team updates', icon: 'people', enabled: signal(true) },
        { name: 'Reminders', icon: 'clock', enabled: signal(false) },
        { name: 'Weekly digest', icon: 'mail', enabled: signal(false) },
    ] as const;
    protected readonly muted = computed(() => this.preferences.every((item) => !item.enabled()));
    protected readonly date = new CalendarDate(2026, 6, 17);
    protected readonly meetingDate = signal(this.date);

    /**
     * Passes the selected day to the adjacent schedule without a time zone conversion.
     * Reselecting the same day preserves the confirmed time.
     * @param selection Calendar selection. This example requires a single day.
     */
    protected chooseDay(selection: UiCalendarSelection): void {
        if (selection instanceof CalendarDate && selection.compare(this.meetingDate()) !== 0) {
            this.meetingDate.set(selection);
        }
    }

    /**
     * Removing a star in Favorites also removes the row. Focus the active filter while the row
     * button is still in the document.
     * @param starred File's starred state shared across all three sections.
     */
    protected toggleStar(starred: WritableSignal<boolean>): void {
        if (this.section() === 'Starred' && starred()) {
            const index = this.sections.findIndex((item) => item.name === this.section());
            this.filters()[index]?.nativeElement.focus();
        }
        starred.update((value) => !value);
    }

    /**
     * Returns all tasks to the queue on the next click after completion. Determine the action
     * before updating the first task.
     */
    protected toggleTasks(): void {
        const done = this.completed() !== this.tasks.length;
        for (const task of this.tasks) task.done.set(done);
    }

    /**
     * Applies one action to every channel, including those changed manually.
     */
    protected toggleNotifications(): void {
        const enabled = this.muted();
        for (const item of this.preferences) item.enabled.set(enabled);
    }
}
