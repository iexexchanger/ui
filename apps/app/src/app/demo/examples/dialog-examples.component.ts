import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogFooterComponent,
    UiDialogHeaderComponent,
    UiDialogScrollableComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import { ExampleCardComponent } from '../../example-card.component';
import { ExamplePageContext } from '../example-page-context';

/**
 * Shows a custom close action in the gallery. The component guide also demonstrates how
 * the header and footer behave when the body is taller than the available space.
 */
@Component({
    selector: 'iex-dialog-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiButtonComponent,
        UiDialogCloseDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogFooterComponent,
        UiDialogHeaderComponent,
        UiDialogScrollableComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Dialog"
            description="Edit a profile, choose how to close the dialog, or keep actions visible as you scroll."
            packageName="@ui/components/dialog"
        >
            <div class="flex flex-wrap justify-center gap-2">
                <ui-dialog [attr.dir]="direction()">
                    <button uiButton uiDialogTrigger variant="outline">
                        {{ showDetails ? 'Custom close button' : 'Open dialog' }}
                    </button>
                    <ui-dialog-content size="sm" [showCloseButton]="false">
                        <ui-dialog-header>
                            <ui-dialog-title>Direction settings</ui-dialog-title>
                            <ui-dialog-description>
                                <bdi>
                                    Change the reading direction of this dialog. The rest of the
                                    page keeps its original layout.
                                </bdi>
                            </ui-dialog-description>
                        </ui-dialog-header>
                        <ui-dialog-footer>
                            <button uiButton variant="outline" (click)="toggleDirection()">
                                {{ direction() === 'ltr' ? 'Switch to RTL' : 'Switch to LTR' }}
                            </button>
                            <button uiButton uiDialogClose>Done</button>
                        </ui-dialog-footer>
                    </ui-dialog-content>
                </ui-dialog>
                @if (showDetails) {
                    <ui-dialog>
                        <button uiButton uiDialogTrigger variant="outline">No close button</button>
                        <ui-dialog-content size="sm" [showCloseButton]="false">
                            <ui-dialog-header>
                                <ui-dialog-title>No close button</ui-dialog-title>
                                <ui-dialog-description>
                                    Press Escape or tap outside the dialog to return to the page.
                                </ui-dialog-description>
                            </ui-dialog-header>
                        </ui-dialog-content>
                    </ui-dialog>
                    @for (sticky of [true, false]; track sticky) {
                        <ui-dialog>
                            <button uiButton uiDialogTrigger variant="outline">
                                {{ sticky ? 'Sticky footer' : 'Scrollable content' }}
                            </button>
                            <ui-dialog-content
                                size="sm"
                                scrollMode="content"
                                [stickyFooter]="sticky"
                            >
                                <ui-dialog-header>
                                    <ui-dialog-title>Writing your profile</ui-dialog-title>
                                    <ui-dialog-description>
                                        {{
                                            sticky
                                                ? 'Scroll through the tips. The Close button stays in view.'
                                                : 'Scroll through the tips without losing the heading.'
                                        }}
                                    </ui-dialog-description>
                                </ui-dialog-header>
                                <ui-dialog-scrollable
                                    class="max-h-[50dvh]"
                                    role="region"
                                    aria-label="Profile tips"
                                    tabindex="0"
                                >
                                    <div class="grid gap-4" [class.pb-4]="sticky">
                                        @for (tip of profileTips; track tip.title) {
                                            <section class="grid gap-1">
                                                <h3 class="font-medium">{{ tip.title }}</h3>
                                                <p class="text-muted-foreground">
                                                    {{ tip.detail }}
                                                </p>
                                            </section>
                                        }
                                    </div>
                                    @if (sticky) {
                                        <ui-dialog-footer showCloseButton />
                                    }
                                </ui-dialog-scrollable>
                            </ui-dialog-content>
                        </ui-dialog>
                    }
                }
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogDetailedExamplesComponent {
    protected readonly showDetails = inject(ExamplePageContext, { optional: true }) !== null;
    protected readonly direction = signal<'ltr' | 'rtl'>('ltr');
    protected readonly profileTips = [
        {
            title: 'Display name',
            detail: 'Choose the name you want people to see in conversations and search results. Include a surname if someone else on the team has the same first name.',
        },
        {
            title: 'Username',
            detail: 'Pick a short handle that teammates can type when they mention you. Try reading it aloud to check that it is easy to spell.',
        },
        {
            title: 'Photo',
            detail: 'Choose an image that stays recognizable at a small size. Keep the subject near the center so a circular crop leaves it in view.',
        },
        {
            title: 'About you',
            detail: 'Introduce your role in one sentence. Add a recent project or a topic you can help with so teammates know when to reach out.',
        },
        {
            title: 'Working hours',
            detail: 'Include your time zone and the hours you usually respond. This helps teammates in other regions find a good time to meet.',
        },
        {
            title: 'Links',
            detail: 'Give each link a short, descriptive name. Open the links once before sharing your profile to check that your teammates can access them.',
        },
    ] as const;

    /**
     * Mirrors the open dialog through its local direction without changing document settings.
     */
    protected toggleDirection(): void {
        this.direction.set(this.direction() === 'ltr' ? 'rtl' : 'ltr');
    }
}
