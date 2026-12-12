import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { ArrowDownToLine, CheckCheck, Paperclip, Reply, ThumbsUp } from '@lucide/icons';
import { UiAvatarComponent, UiAvatarFallbackComponent } from '@ui/components/avatar';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiBubbleComponent,
    UiBubbleContentComponent,
    UiBubbleGroupComponent,
    UiBubbleReactionsComponent,
    type UiBubbleVariant,
} from '@ui/components/bubble';
import {
    UiMessageComponent,
    UiMessageGroupComponent,
    UiMessageAvatarComponent,
    UiMessageContentComponent,
    UiMessageHeaderComponent,
    UiMessageFooterComponent,
} from '@ui/components/message';
import { UiMarkerComponent, UiMarkerContentComponent } from '@ui/components/marker';

/**
 * Demonstrates message composition, surface variants, attachments, and reactions. Theme and
 * direction controls reuse the same components. Each reaction's accessible name updates with
 * its visible count.
 */
@Component({
    selector: 'iex-message-examples',
    imports: [
        UiIconComponent,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiButtonComponent,
        UiBubbleComponent,
        UiBubbleContentComponent,
        UiBubbleGroupComponent,
        UiBubbleReactionsComponent,
        UiMessageComponent,
        UiMessageGroupComponent,
        UiMessageAvatarComponent,
        UiMessageContentComponent,
        UiMessageHeaderComponent,
        UiMessageFooterComponent,
        UiMarkerComponent,
        UiMarkerContentComponent,
    ],
    host: { class: 'block min-w-0 w-full' },
    template: `
        <div
            class="space-y-6 rounded-xl bg-background p-3 text-foreground sm:p-4"
            [class.dark]="dark()"
            [dir]="rtl() ? 'rtl' : 'ltr'"
            data-example="message-showcase"
        >
            <div class="flex flex-wrap gap-2">
                <button
                    uiButton
                    size="sm"
                    variant="outline"
                    [attr.aria-pressed]="dark()"
                    (click)="toggleTheme()"
                >
                    Dark message theme
                </button>
                <button
                    uiButton
                    size="sm"
                    variant="outline"
                    [attr.aria-pressed]="rtl()"
                    (click)="toggleDirection()"
                >
                    RTL messages
                </button>
            </div>
            <div class="grid min-w-0 items-start gap-8 lg:grid-cols-2">
                <section class="min-w-0 space-y-5 lg:col-span-2">
                    <h3 class="text-sm font-medium">Team conversation</h3>
                    <div
                        class="rounded-xl py-2 sm:border sm:border-border sm:bg-card sm:px-6 sm:py-8"
                    >
                        <ui-message-group
                            class="mx-auto w-full max-w-lg gap-6"
                            aria-label="Team conversation"
                        >
                            <ui-message>
                                <ui-message-avatar>
                                    <ui-avatar>
                                        <ui-avatar-fallback>AS</ui-avatar-fallback>
                                    </ui-avatar>
                                </ui-message-avatar>
                                <ui-message-content>
                                    <ui-message-header>Anna Smirnova</ui-message-header>
                                    <ui-bubble variant="secondary">
                                        <ui-bubble-content>
                                            The mockup is ready. Please review the new screen.
                                        </ui-bubble-content>
                                    </ui-bubble>
                                    <ui-message-footer><time>10:24</time></ui-message-footer>
                                </ui-message-content>
                            </ui-message>
                            <ui-message align="end">
                                <ui-message-avatar>
                                    <ui-avatar>
                                        <ui-avatar-fallback>YOU</ui-avatar-fallback>
                                    </ui-avatar>
                                </ui-message-avatar>
                                <ui-message-content>
                                    <ui-message-header>You</ui-message-header>
                                    <ui-bubble>
                                        <ui-bubble-content>
                                            Thanks! I’m reviewing it now. The spacing and icons look
                                            consistent.
                                        </ui-bubble-content>
                                    </ui-bubble>
                                    <ui-message-footer>
                                        <time>10:25</time>
                                        <ui-icon
                                            [icon]="icons.read"
                                            class="inline-flex text-[0.75rem]"
                                            aria-hidden="true"
                                        />
                                        <span class="sr-only">Read</span>
                                    </ui-message-footer>
                                </ui-message-content>
                            </ui-message>
                            <ui-marker variant="separator">
                                <ui-marker-content>Today</ui-marker-content>
                            </ui-marker>
                            <ui-message>
                                <ui-message-avatar>
                                    <ui-avatar>
                                        <ui-avatar-fallback>AS</ui-avatar-fallback>
                                    </ui-avatar>
                                </ui-message-avatar>
                                <ui-message-content>
                                    <ui-message-header>Anna Smirnova</ui-message-header>
                                    <ui-bubble variant="outline">
                                        <ui-bubble-content>
                                            Looks good. Ready for development.
                                        </ui-bubble-content>
                                        <ui-bubble-reactions align="start">
                                            <button
                                                uiButton
                                                size="xs"
                                                variant="ghost"
                                                class="rounded-full"
                                                [attr.aria-pressed]="liked()"
                                                [attr.aria-label]="
                                                    'Like message, ' +
                                                    (liked() ? 4 : 3) +
                                                    ' reactions'
                                                "
                                                (click)="toggleReaction()"
                                            >
                                                <ui-icon [icon]="icons.like" aria-hidden="true" />
                                                {{ liked() ? 4 : 3 }}
                                            </button>
                                        </ui-bubble-reactions>
                                    </ui-bubble>
                                    <ui-message-footer class="pt-3">
                                        <time>10:26</time>
                                        <button
                                            uiButton
                                            size="icon-xs"
                                            variant="ghost"
                                            aria-label="Reply to Anna"
                                            (click)="reply()"
                                        >
                                            <ui-icon [icon]="icons.reply" />
                                        </button>
                                        @if (replying()) {
                                            <span role="status">Answer selected</span>
                                        }
                                    </ui-message-footer>
                                </ui-message-content>
                            </ui-message>
                        </ui-message-group>
                    </div>
                </section>
                <section id="message-bubble-examples" class="min-w-0 space-y-5">
                    <h3 class="text-sm font-medium">Bubble · surface variants</h3>
                    <ui-bubble-group
                        class="flex-row flex-wrap gap-2"
                        aria-label="Message surface variants"
                    >
                        @for (variant of variants; track variant) {
                            <ui-bubble [variant]="variant">
                                <ui-bubble-content>{{ variant }}</ui-bubble-content>
                            </ui-bubble>
                        }
                    </ui-bubble-group>
                    <ui-bubble variant="tinted">
                        <button
                            uiBubbleContent
                            type="button"
                            class="flex items-center gap-3"
                            (click)="openAttachment()"
                        >
                            <ui-icon
                                [icon]="icons.attachment"
                                class="text-[0.875rem]"
                                aria-hidden="true"
                            />
                            <span class="min-w-0">
                                <span class="block font-medium">Project overview.pdf</span>
                                <span class="block text-xs text-muted-foreground">
                                    PDF · 240 KB
                                </span>
                            </span>
                            <ui-icon
                                [icon]="icons.download"
                                class="text-[0.75rem]"
                                aria-hidden="true"
                            />
                        </button>
                    </ui-bubble>
                    @if (attachmentOpened()) {
                        <p class="text-xs text-muted-foreground" role="status">
                            Attachment selected — example action.
                        </p>
                    }
                </section>
                <section class="min-w-0 space-y-5">
                    <h3 class="text-sm font-medium">Grouping and multiline actions</h3>
                    <ui-message-group
                        class="gap-2 sm:rounded-xl sm:border sm:border-border sm:bg-card sm:p-5"
                    >
                        <ui-message>
                            <ui-message-avatar />
                            <ui-message-content>
                                <ui-bubble variant="secondary">
                                    <ui-bubble-content>
                                        I’ll start with a short overview.
                                    </ui-bubble-content>
                                </ui-bubble>
                            </ui-message-content>
                        </ui-message>
                        <ui-message data-example="message-wrapped-footer">
                            <ui-message-avatar>
                                <ui-avatar><ui-avatar-fallback>MK</ui-avatar-fallback></ui-avatar>
                            </ui-message-avatar>
                            <ui-message-content>
                                <ui-bubble variant="secondary">
                                    <ui-bubble-content>
                                        Then all project resources. Actions wrap on narrow screens
                                        onto the next line.
                                    </ui-bubble-content>
                                </ui-bubble>
                                <ui-message-footer>
                                    <span>Michael · 10:28</span>
                                    <button uiButton size="sm" variant="ghost" (click)="reply()">
                                        Reply
                                    </button>
                                    <button
                                        uiButton
                                        size="sm"
                                        variant="ghost"
                                        (click)="openAttachment()"
                                    >
                                        Attachments
                                    </button>
                                </ui-message-footer>
                            </ui-message-content>
                        </ui-message>
                    </ui-message-group>
                </section>
                <section class="min-w-0 space-y-5">
                    <h3 class="text-sm font-medium">Reply without a background</h3>
                    <ui-message>
                        <ui-message-content>
                            <ui-message-header>Alex</ui-message-header>
                            <ui-bubble variant="ghost">
                                <ui-bubble-content>
                                    <p class="mb-3">Done. This update includes:</p>
                                    <ul class="list-disc space-y-2 ps-5">
                                        <li>Clear spacing and readable text.</li>
                                        <li>Support for narrow screens and RTL.</li>
                                        <li>Actions with accessible labels.</li>
                                    </ul>
                                </ui-bubble-content>
                            </ui-bubble>
                            <ui-message-footer><time>Just now</time></ui-message-footer>
                        </ui-message-content>
                    </ui-message>
                    <details class="rounded-lg border border-border px-4 py-3 text-sm">
                        <summary class="cursor-pointer font-medium">
                            Long text without spaces
                        </summary>
                        <ui-message align="end" class="mt-4">
                            <ui-message-content>
                                <ui-bubble variant="outline">
                                    <ui-bubble-content>
                                        AVeryLongMessageIdentifierWithoutSpacesThatShouldNotCauseHorizontalScrolling
                                    </ui-bubble-content>
                                </ui-bubble>
                            </ui-message-content>
                        </ui-message>
                    </details>
                </section>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageExamplesComponent {
    protected readonly dark = signal(false);
    protected readonly rtl = signal(false);
    protected readonly liked = signal(false);
    protected readonly replying = signal(false);
    protected readonly attachmentOpened = signal(false);
    protected readonly variants: readonly UiBubbleVariant[] = [
        'default',
        'secondary',
        'muted',
        'tinted',
        'outline',
        'ghost',
        'destructive',
    ];
    protected readonly icons = {
        attachment: Paperclip,
        download: ArrowDownToLine,
        like: ThumbsUp,
        reply: Reply,
        read: CheckCheck,
    };

    /**
     * Changes the theme in this example and preserves the rest of the page settings.
     */
    protected toggleTheme(): void {
        this.dark.update((value) => !value);
    }

    /**
     * Changes text direction to check the logical edges of messages and reactions.
     */
    protected toggleDirection(): void {
        this.rtl.update((value) => !value);
    }

    /**
     * Updates the visible reaction count and aria-pressed together.
     */
    protected toggleReaction(): void {
        this.liked.update((value) => !value);
    }

    /**
     * Confirms message selection locally without transmitting data.
     */
    protected reply(): void {
        this.replying.set(true);
    }

    /**
     * Marks the sample attachment as selected without downloading an external file.
     */
    protected openAttachment(): void {
        this.attachmentOpened.set(true);
    }
}
