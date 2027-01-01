import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    model,
    signal,
    viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArrowRight, ArrowUp, ArrowUpRight } from '@lucide/icons';
import { UiAvatarComponent, UiAvatarFallbackComponent } from '@ui/components/avatar';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import { UiCardComponent, UiCardTitleComponent } from '@ui/components/card';
import {
    UiInputGroupAddonComponent,
    UiInputGroupButtonDirective,
    UiInputGroupComponent,
    UiInputGroupInputDirective,
} from '@ui/components/input-group';
import { UiSwitchComponent } from '@ui/components/switch';
import {
    UiTabsComponent,
    UiTabsContentComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
} from '@ui/components/tabs';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';

/**
 * Combines the profile and local chat with the supplied settings card. A two-way model shares
 * notifications with the Controls card. Messages stay in this instance. IME text becomes
 * available to send once composition ends.
 */
@Component({
    selector: 'iex-home-examples',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './home-examples.component.html',
    styleUrl: './home-examples.component.css',
    imports: [
        RouterLink,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiBadgeComponent,
        UiButtonComponent,
        UiCardComponent,
        UiControlGlyphComponent,
        UiCardTitleComponent,
        UiInputGroupAddonComponent,
        UiInputGroupButtonDirective,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiSwitchComponent,
        UiTabsComponent,
        UiTabsContentComponent,
        UiTabsListComponent,
        UiTabsTriggerComponent,
    ],
})
export class HomeExamplesComponent {
    readonly notifications = model(true);

    private static readonly MAX_MESSAGES = 30;
    private readonly messageList = viewChild.required<ElementRef<HTMLElement>>('messageList');
    private messageSequence = 0;

    protected readonly icons = { arrow: ArrowRight, up: ArrowUp, open: ArrowUpRight };
    protected readonly maxMessageLength = 1000;
    protected readonly message = signal('');
    protected readonly composing = signal(false);
    protected readonly messages = signal<readonly { readonly id: number; readonly text: string }[]>(
        [{ id: 0, text: 'How does the new preview look?' }],
    );

    /**
     * Scrolls the history after inserting a message. Separate browser render phases measure the
     * list and update its scroll position.
     */
    constructor() {
        afterRenderEffect({
            /**
             * Tracks history changes and measures the updated list.
             *
             * @returns List element and its full height in pixels.
             */
            earlyRead: () => {
                this.messages();
                const element = this.messageList().nativeElement;
                return { element, top: element.scrollHeight };
            },
            /**
             * Scrolls to the latest message without measuring the layout again.
             *
             * @param position Measurement from the preceding render phase.
             */
            write: (position) => {
                const { element, top } = position();
                element.scrollTop = top;
            },
        });
    }

    /**
     * Handles Enter during rapid typing even before the send button becomes enabled. Leave IME
     * candidate confirmation to the browser.
     *
     * @param event Key event in the message editor.
     * @param composer Field to clear after sending.
     */
    protected onComposerKeydown(event: KeyboardEvent, composer: HTMLInputElement): void {
        if (
            event.key !== 'Enter' ||
            event.defaultPrevented ||
            this.composing() ||
            event.isComposing ||
            event.keyCode === 229 ||
            !this.message().trim()
        ) {
            return;
        }
        event.preventDefault();
        this.sendMessage(composer);
    }

    /**
     * Adds nonblank text and returns focus from the button to the editor. During IME
     * composition, ignore native submit events that can follow Enter without an isComposing
     * flag. Stable keys keep screen readers from repeating the history when old messages drop
     * out.
     *
     * @param composer Input for this chat instance.
     */
    protected sendMessage(composer: HTMLInputElement): void {
        const text = this.message().trim().slice(0, this.maxMessageLength);
        if (this.composing() || !text) {
            return;
        }
        const entry = { id: ++this.messageSequence, text };
        const history = [...this.messages(), entry];
        this.messages.set(history.slice(-HomeExamplesComponent.MAX_MESSAGES));
        this.message.set('');
        // Typing and pressing Enter can restore the initial model value within one frame.
        composer.value = '';
        composer.focus({ preventScroll: true });
    }
}
