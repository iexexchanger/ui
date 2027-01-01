import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    input,
    signal,
    viewChild,
} from '@angular/core';
import {
    UiAvatarComponent,
    UiAvatarFallbackComponent,
    UiAvatarImageComponent,
} from '@ui/components/avatar';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import { DraftValueDirective } from '../../draft-value.directive';
import type { CreateDesign } from '../create-design';
import { SampleIconComponent } from './sample-icon.component';

/**
 * Keeps messages and drafts local to this preview card. They survive hydration and theme
 * changes and disappear when the card is destroyed. The form sends no text outside the component.
 */
@Component({
    selector: 'iex-sample-chat',
    imports: [
        DraftValueDirective,
        SampleIconComponent,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiAvatarImageComponent,
        UiButtonComponent,
        UiInputDirective,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sample-chat.component.html',
    styleUrl: './sample-chat.component.css',
})
export class SampleChatComponent {
    readonly design = input.required<CreateDesign>();

    private readonly transcript = viewChild.required<ElementRef<HTMLDivElement>>('transcript');
    protected readonly replies = signal<readonly string[]>(['Yes, it looks great!']);
    protected readonly draft = signal('');

    /**
     * Scrolls only the log after rendering a new message. Typing and theme changes leave the
     * reading position alone. Separate browser render phases handle measurement and scrolling.
     */
    constructor() {
        afterRenderEffect({
            earlyRead: () => {
                if (this.replies().length === 1) return null;
                return this.transcript().nativeElement.scrollHeight;
            },
            write: (height) => {
                const bottom = height();
                if (bottom !== null) this.transcript().nativeElement.scrollTop = bottom;
            },
        });
    }

    /**
     * Adds a message on Enter or button click and restores focus before disabling the button.
     * Allows repeated replies and ignores blank messages.
     * @param event Native form submission to cancel.
     * @param field Input for the next message.
     */
    protected send(event: Event, field: HTMLInputElement): void {
        event.preventDefault();
        const message = this.draft().trim();
        if (!message) return;
        field.focus();
        this.replies.update((messages) => [...messages, message]);
        this.draft.set('');
    }
}
