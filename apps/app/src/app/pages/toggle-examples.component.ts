import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiIconComponent } from '@ui/utils';
import { Bookmark, Italic, LetterB, Underline } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import { UiToggleComponent } from '@ui/components/toggle';
import type { UiToggleChangeEvent, UiToggleSize } from '@ui/components/toggle';

/**
 * Demonstrates standalone toggles, form bindings, and combinations with buttons.
 *
 * Examples use the public API and store state in local signals or a typed form. Toggling
 * requires no network requests. Lucide icons follow the component's dimensions. Text actions
 * retain their visible labels as accessible names across state changes.
 */
@Component({
    selector: 'iex-toggle-examples',
    imports: [
        UiToggleComponent,
        UiButtonComponent,
        UiIconComponent,
        ReactiveFormsModule,
        FormField,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4"
        >
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="space-y-3" data-example="toggle-basic">
                    <h3 class="text-sm font-medium">Formatting</h3>
                    <div class="flex flex-wrap gap-2">
                        <button uiToggle aria-label="Bold"><ui-icon [icon]="boldIcon" /></button>
                        <button uiToggle aria-label="Italic">
                            <ui-icon [icon]="italicIcon" />
                        </button>
                        <button uiToggle aria-label="Underlined">
                            <ui-icon [icon]="underlineIcon" />
                        </button>
                    </div>
                </section>

                <section class="space-y-3" data-example="toggle-outline">
                    <h3 class="text-sm font-medium">Outline variant</h3>
                    <div class="flex flex-wrap gap-2">
                        <button uiToggle variant="outline" aria-label="Outlined bold">
                            <ui-icon [icon]="boldIcon" />
                        </button>
                        <button uiToggle variant="outline" aria-label="Outlined italic">
                            <ui-icon [icon]="italicIcon" />
                        </button>
                        <button uiToggle variant="outline" aria-label="Outlined underline">
                            <ui-icon [icon]="underlineIcon" />
                        </button>
                    </div>
                </section>

                <section class="space-y-3" data-example="toggle-text">
                    <h3 class="text-sm font-medium">Icon and text</h3>
                    <div class="flex flex-wrap gap-2">
                        <button uiToggle variant="outline">
                            <ui-icon [icon]="italicIcon" data-icon="inline-start" />
                            Italic
                        </button>
                        <button uiToggle variant="outline">
                            Underline
                            <ui-icon [icon]="underlineIcon" data-icon="inline-end" />
                        </button>
                        <button uiToggle variant="outline">Text</button>
                    </div>
                </section>

                <section class="space-y-3" data-example="toggle-sizes">
                    <h3 class="text-sm font-medium">Sizes</h3>
                    <div class="flex flex-wrap items-center gap-3">
                        @for (size of sizes; track size) {
                            <button
                                uiToggle
                                variant="outline"
                                [size]="size"
                                [aria-label]="'Italic: ' + size"
                            >
                                <ui-icon [icon]="italicIcon" />
                            </button>
                        }
                    </div>
                    <p class="text-xs text-muted-foreground">sm · default · lg</p>
                </section>

                <section class="space-y-3" data-example="toggle-bookmark">
                    <h3 class="text-sm font-medium">Bookmark</h3>
                    <button
                        uiToggle
                        variant="outline"
                        [(pressed)]="bookmarked"
                        class="gap-2 data-[state=on]:bg-transparent data-[state=on]:text-blue-500 data-[state=on]:hover:bg-muted"
                    >
                        <ui-icon [icon]="bookmarkIcon" data-icon="inline-start" />
                        {{ bookmarked() ? 'Bookmarked' : 'Save' }}
                    </button>
                    <p class="text-sm text-muted-foreground">
                        {{ bookmarked() ? 'Page saved.' : 'The page has not been saved yet.' }}
                    </p>
                </section>

                <section class="space-y-3" data-example="toggle-states">
                    <h3 class="text-sm font-medium">Disabled and invalid states</h3>
                    <div class="flex flex-wrap gap-2">
                        <button uiToggle disabled aria-label="Disabled italic">
                            <ui-icon [icon]="italicIcon" />
                        </button>
                        <button
                            uiToggle
                            variant="outline"
                            disabled
                            defaultPressed
                            aria-label="Disabled bookmark"
                        >
                            <ui-icon [icon]="bookmarkIcon" />
                        </button>
                        <button uiToggle variant="outline" aria-invalid="true">Invalid</button>
                    </div>
                </section>

                <section class="space-y-3 md:col-span-2" data-example="toggle-button-sizes">
                    <h3 class="text-sm font-medium">Matches the Button height</h3>
                    <div class="grid gap-4 sm:grid-cols-3">
                        @for (size of sizes; track size) {
                            <div class="space-y-2 rounded-lg border p-3">
                                <p class="text-xs text-muted-foreground">{{ size }}</p>
                                <div class="flex flex-wrap items-center gap-2">
                                    <button uiButton variant="outline" [size]="size">Text</button>
                                    <button uiToggle variant="outline" [size]="size">Text</button>
                                </div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <button
                                        uiButton
                                        variant="outline"
                                        [size]="
                                            size === 'default'
                                                ? 'icon'
                                                : size === 'sm'
                                                  ? 'icon-sm'
                                                  : 'icon-lg'
                                        "
                                        aria-label="Italic: button"
                                    >
                                        <ui-icon [icon]="italicIcon" />
                                    </button>
                                    <button
                                        uiToggle
                                        variant="outline"
                                        [size]="size"
                                        aria-label="Italic: toggle"
                                    >
                                        <ui-icon [icon]="italicIcon" />
                                    </button>
                                </div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <button uiButton variant="outline" [size]="size">
                                        <ui-icon [icon]="italicIcon" data-icon="inline-start" />
                                        Italic
                                    </button>
                                    <button uiToggle variant="outline" [size]="size">
                                        <ui-icon [icon]="italicIcon" data-icon="inline-start" />
                                        Italic
                                    </button>
                                </div>
                            </div>
                        }
                    </div>
                </section>

                <section class="space-y-3" data-example="toggle-forms">
                    <h3 class="text-sm font-medium">Angular Forms</h3>
                    <div class="flex flex-wrap gap-2">
                        <button uiToggle variant="outline" [formControl]="favorite">
                            Favorites
                        </button>
                        <button uiToggle variant="outline" [formField]="fields.pinned">Pin</button>
                        <button uiButton variant="ghost" (click)="resetForms()">Reset</button>
                    </div>
                    <p class="text-sm text-muted-foreground">
                        Favorite: {{ favorite.value ? 'yes' : 'no' }}. Pinned:
                        {{ preferences().pinned ? 'yes' : 'no' }}.
                    </p>
                </section>

                <section class="space-y-3" data-example="toggle-cancel">
                    <h3 class="text-sm font-medium">Change canceled</h3>
                    <button
                        uiToggle
                        variant="outline"
                        defaultPressed
                        (pressedChangeDetails)="keepPinned($event)"
                    >
                        <ui-icon [icon]="bookmarkIcon" data-icon="inline-start" />
                        Required bookmark
                    </button>
                    <p class="text-sm text-muted-foreground" role="status">
                        {{ cancellationMessage() }}
                    </p>
                </section>

                <section class="space-y-3" data-example="toggle-rtl" dir="rtl">
                    <h3 class="text-sm font-medium">Right to left</h3>
                    <button uiToggle variant="outline">
                        <ui-icon [icon]="bookmarkIcon" data-icon="inline-start" />
                        حفظ
                    </button>
                </section>
            </div>
            <div class="mt-6 flex flex-wrap gap-3 border-t pt-4">
                <button uiToggle variant="outline" [(pressed)]="dark">Dark theme</button>
                <p class="self-center text-xs text-muted-foreground">
                    Tab to focus. Enter or Space to toggle.
                </p>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToggleExamplesComponent {
    protected readonly boldIcon = LetterB;
    protected readonly italicIcon = Italic;
    protected readonly underlineIcon = Underline;
    protected readonly bookmarkIcon = Bookmark;
    protected readonly sizes: readonly UiToggleSize[] = ['sm', 'default', 'lg'];
    protected readonly bookmarked = signal(false);
    protected readonly dark = signal(false);
    protected readonly favorite = new FormControl(false, { nonNullable: true });
    protected readonly preferences = signal({ pinned: false });
    protected readonly fields = form(this.preferences);
    protected readonly cancellationMessage = signal('This bookmark must remain selected.');

    /**
     * Resets both forms through their public APIs. Reusing the same toggles demonstrates how a
     * reset updates existing DOM elements.
     */
    protected resetForms(): void {
        this.favorite.reset();
        this.fields().reset({ pinned: false });
    }

    /**
     * Blocks an attempt to turn off a required setting before the model changes. A status
     * region announces the reason without opening a dialog.
     */
    protected keepPinned(event: UiToggleChangeEvent): void {
        if (!event.pressed) {
            event.cancel();
            this.cancellationMessage.set(
                'Change prevented: the required bookmark remains selected.',
            );
        }
    }
}
