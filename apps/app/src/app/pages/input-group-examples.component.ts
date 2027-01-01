import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { UiIconComponent } from '@ui/utils';
import {
    ArrowUp,
    Check,
    ChevronDown,
    Code,
    Copy,
    CreditCard,
    Info,
    Mail,
    Plus,
    Search,
    Star,
} from '@lucide/icons';

import type { UiInputSize } from '@ui/components/input';
import { UiButtonComponent } from '@ui/components/button';
import { UiButtonGroupComponent } from '@ui/components/button-group';
import {
    UiInputGroupAddonComponent,
    UiInputGroupButtonDirective,
    UiInputGroupComponent,
    UiInputGroupInputDirective,
    UiInputGroupTextComponent,
    UiInputGroupTextareaDirective,
} from '@ui/components/input-group';
import type { UiInputGroupButtonSize } from '@ui/components/input-group';
import { UiLabelDirective } from '@ui/components/label';
import { UiKbdComponent } from '@ui/components/kbd';
import { UiSpinnerComponent } from '@ui/components/spinner';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuPortalComponent,
    UiDropdownMenuTriggerDirective,
} from '@ui/components/dropdown-menu';
import {
    UiTooltipComponent,
    UiTooltipContentComponent,
    UiTooltipTriggerDirective,
} from '@ui/components/tooltip';

/**
 * Demonstrates Input Group with native fields bound to Angular Forms.
 *
 * Keyboard order starts with the input, followed by its add-ons. Actions report results in a
 * shared status region. Copy uses CDK Clipboard, the menu changes search scope, and forms
 * validate locally. Action names include visible text and clarify size or search scope.
 */
@Component({
    selector: 'iex-input-group-examples',
    imports: [
        ReactiveFormsModule,
        CdkTextareaAutosize,
        UiIconComponent,
        UiButtonComponent,
        UiButtonGroupComponent,
        UiInputGroupComponent,
        UiInputGroupAddonComponent,
        UiInputGroupInputDirective,
        UiInputGroupTextareaDirective,
        UiInputGroupButtonDirective,
        UiInputGroupTextComponent,
        UiLabelDirective,
        UiKbdComponent,
        UiSpinnerComponent,
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuPortalComponent,
        UiDropdownMenuTriggerDirective,
        UiTooltipComponent,
        UiTooltipContentComponent,
        UiTooltipTriggerDirective,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4"
        >
            <div
                class="mb-6 flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Input Group size"
            >
                @for (option of sizes; track option.value) {
                    <button
                        uiButton
                        variant="outline"
                        [attr.aria-pressed]="selectedSize() === option.value"
                        (click)="selectedSize.set(option.value)"
                    >
                        {{ option.label }}
                    </button>
                }
            </div>
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="min-w-0 space-y-3" data-example="ig-basic">
                    <h3 class="text-sm font-medium">Search and icons</h3>
                    <ui-input-group [size]="selectedSize()">
                        <input uiInputGroupInput placeholder="Search…" aria-label="Quick search" />
                        <ui-input-group-addon><ui-icon [icon]="searchIcon" /></ui-input-group-addon>
                        <ui-input-group-addon align="inline-end">12 results</ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            type="email"
                            placeholder="Email"
                            aria-label="Email with an icon"
                        />
                        <ui-input-group-addon><ui-icon [icon]="mailIcon" /></ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            inputmode="numeric"
                            placeholder="Card number"
                            aria-label="Card number"
                        />
                        <ui-input-group-addon><ui-icon [icon]="cardIcon" /></ui-input-group-addon>
                        <ui-input-group-addon align="inline-end">
                            <ui-icon [icon]="checkIcon" />
                        </ui-input-group-addon>
                    </ui-input-group>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-text">
                    <h3 class="text-sm font-medium">Text addons</h3>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            inputmode="decimal"
                            placeholder="0.00"
                            aria-label="Amount in dollars"
                        />
                        <ui-input-group-addon>
                            <ui-input-group-text>$</ui-input-group-text>
                        </ui-input-group-addon>
                        <ui-input-group-addon align="inline-end">
                            <ui-input-group-text>USD</ui-input-group-text>
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            placeholder="example.com"
                            dir="ltr"
                            aria-label="Website address"
                        />
                        <ui-input-group-addon>
                            <ui-input-group-text dir="ltr">https://</ui-input-group-text>
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            dir="auto"
                            placeholder="Name"
                            aria-label="Domain username"
                        />
                        <ui-input-group-addon align="inline-end">
                            <ui-input-group-text dir="ltr">&#64;company.com</ui-input-group-text>
                        </ui-input-group-addon>
                    </ui-input-group>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-align">
                    <h3 class="text-sm font-medium">Four placements</h3>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            placeholder="Leading addon"
                            aria-label="Start of line"
                        />
                        <ui-input-group-addon align="inline-start">
                            <ui-icon [icon]="searchIcon" />
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            placeholder="Trailing addon"
                            aria-label="End of line"
                        />
                        <ui-input-group-addon align="inline-end">
                            <ui-icon [icon]="infoIcon" />
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()">
                        <input uiInputGroupInput id="ig-name" placeholder="Enter your name" />
                        <ui-input-group-addon align="block-start">
                            <label uiLabel for="ig-name">Full name</label>
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            inputmode="decimal"
                            placeholder="Enter an amount"
                            aria-label="Amount with a bottom label"
                        />
                        <ui-input-group-addon align="block-end">
                            <ui-input-group-text>Amount in USD</ui-input-group-text>
                        </ui-input-group-addon>
                    </ui-input-group>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-actions">
                    <h3 class="text-sm font-medium">Buttons and sizes</h3>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            [value]="publicUrl"
                            readonly
                            aria-label="Copyable link"
                        />
                        <ui-input-group-addon align="inline-end">
                            <button
                                uiInputGroupButton
                                size="icon"
                                aria-label="Copy link"
                                (click)="copy(publicUrl)"
                            >
                                <ui-icon [icon]="copyIcon" />
                            </button>
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()" class="rounded-full">
                        <input
                            uiInputGroupInput
                            placeholder="Add to favorites"
                            aria-label="Favorite address"
                        />
                        <ui-input-group-addon align="inline-end">
                            <button
                                uiInputGroupButton
                                size="icon"
                                class="rounded-full"
                                aria-label="Favorites"
                                [attr.aria-pressed]="favorite()"
                                (click)="favorite.set(!favorite())"
                            >
                                <ui-icon [icon]="starIcon" [class.text-primary]="favorite()" />
                            </button>
                        </ui-input-group-addon>
                    </ui-input-group>
                    @for (size of buttonSizes; track size) {
                        <ui-input-group [size]="selectedSize()">
                            <input
                                uiInputGroupInput
                                [attr.aria-label]="'Button size ' + size"
                                [placeholder]="size"
                            />
                            <ui-input-group-addon align="inline-end">
                                <button
                                    uiInputGroupButton
                                    variant="secondary"
                                    [size]="size"
                                    (click)="record('Button size: ' + size)"
                                >
                                    @if (
                                        size === 'icon' || size === 'icon-xs' || size === 'icon-sm'
                                    ) {
                                        <ui-icon [icon]="plusIcon" aria-hidden="true" />
                                        <span class="sr-only">Add, size {{ size }}</span>
                                    } @else {
                                        Search
                                        <span class="sr-only">, size {{ size }}</span>
                                    }
                                </button>
                            </ui-input-group-addon>
                        </ui-input-group>
                    }
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-kbd">
                    <h3 class="text-sm font-medium">Keyboard controls and hints</h3>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            placeholder="Search project…"
                            aria-label="Search with a keyboard shortcut"
                        />
                        <ui-input-group-addon><ui-icon [icon]="searchIcon" /></ui-input-group-addon>
                        <ui-input-group-addon align="inline-end">
                            <ui-kbd>⌘ K</ui-kbd>
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            placeholder="Project name"
                            aria-label="Project with a tooltip"
                        />
                        <ui-input-group-addon align="inline-end">
                            <ui-tooltip>
                                <button
                                    uiInputGroupButton
                                    uiTooltipTrigger
                                    size="icon"
                                    aria-label="Visible to project members"
                                >
                                    <ui-icon [icon]="infoIcon" />
                                </button>
                                <ui-tooltip-content>Visible to project members.</ui-tooltip-content>
                            </ui-tooltip>
                        </ui-input-group-addon>
                    </ui-input-group>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-menu">
                    <h3 class="text-sm font-medium">Menu and button group</h3>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            placeholder="Enter a search query"
                            aria-label="Search query with scope"
                        />
                        <ui-input-group-addon align="inline-end">
                            <ui-dropdown-menu>
                                <button
                                    uiInputGroupButton
                                    uiDropdownMenuTrigger
                                    [attr.aria-label]="'Search scope: ' + searchScope()"
                                >
                                    {{ searchScope() }}
                                    <ui-icon [icon]="chevronIcon" />
                                </button>
                                <ui-dropdown-menu-portal>
                                    <ui-dropdown-menu-content align="end" [class]="menuClass()">
                                        @for (scope of searchScopes; track scope) {
                                            <ui-dropdown-menu-item
                                                (selected)="searchScope.set(scope)"
                                            >
                                                {{ scope }}
                                            </ui-dropdown-menu-item>
                                        }
                                    </ui-dropdown-menu-content>
                                </ui-dropdown-menu-portal>
                            </ui-dropdown-menu>
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-button-group class="w-full" aria-label="Search with an external button">
                        <ui-input-group [size]="selectedSize()">
                            <input
                                #groupSearch
                                uiInputGroupInput
                                placeholder="Search…"
                                aria-label="Search in a button group"
                            />
                            <ui-input-group-addon>
                                <ui-icon [icon]="searchIcon" />
                            </ui-input-group-addon>
                        </ui-input-group>
                        <button uiButton variant="outline" (click)="search(groupSearch.value)">
                            Search
                        </button>
                    </ui-button-group>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-comment">
                    <h3 class="text-sm font-medium">Multiline input</h3>
                    <form (submit)="submitComment($event)">
                        <ui-input-group [size]="selectedSize()">
                            <textarea
                                uiInputGroupTextarea
                                [formControl]="comment"
                                maxlength="280"
                                placeholder="Write a comment…"
                                aria-label="Comment"
                                class="max-h-48"
                                aria-describedby="ig-comment-count"
                            ></textarea>
                            <ui-input-group-addon align="block-end" class="flex-wrap">
                                <ui-input-group-text id="ig-comment-count">
                                    {{ comment.value.length }}/280
                                </ui-input-group-text>
                                <button
                                    uiInputGroupButton
                                    type="submit"
                                    variant="default"
                                    size="sm"
                                    class="ms-auto"
                                >
                                    Send
                                </button>
                            </ui-input-group-addon>
                        </ui-input-group>
                    </form>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-editor">
                    <h3 class="text-sm font-medium">Header and footer</h3>
                    <ui-input-group [size]="selectedSize()">
                        <textarea
                            uiInputGroupTextarea
                            [formControl]="code"
                            aria-label="Example code"
                            spellcheck="false"
                            class="min-h-32 max-h-56 font-mono text-sm"
                        ></textarea>
                        <ui-input-group-addon align="block-start" class="border-b">
                            <ui-input-group-text class="font-mono">
                                <ui-icon [icon]="codeIcon" />
                                script.js
                            </ui-input-group-text>
                            <button
                                uiInputGroupButton
                                size="icon"
                                class="ms-auto"
                                aria-label="Copy code"
                                (click)="copy(code.value)"
                            >
                                <ui-icon [icon]="copyIcon" />
                            </button>
                        </ui-input-group-addon>
                        <ui-input-group-addon align="block-end" class="border-t flex-wrap">
                            <ui-input-group-text class="text-xs">
                                {{ code.value.length }} characters
                            </ui-input-group-text>
                            <button
                                uiInputGroupButton
                                size="sm"
                                variant="default"
                                class="ms-auto"
                                (click)="record('Demo changes saved')"
                            >
                                Save
                            </button>
                        </ui-input-group-addon>
                    </ui-input-group>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-custom">
                    <h3 class="text-sm font-medium">Custom control</h3>
                    <ui-input-group [size]="selectedSize()">
                        <textarea
                            #customText
                            data-input-group-control
                            cdkTextareaAutosize
                            [cdkAutosizeMinRows]="2"
                            [cdkAutosizeMaxRows]="6"
                            class="w-full min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2 text-base outline-none md:text-sm"
                            placeholder="Height adjusts to the content…"
                            aria-label="Autosizing input"
                        ></textarea>
                        <ui-input-group-addon align="block-end">
                            <ui-input-group-text>Automatic height</ui-input-group-text>
                            <button
                                uiInputGroupButton
                                size="icon"
                                variant="default"
                                class="ms-auto"
                                aria-label="Accept text"
                                (click)="
                                    record(customText.value.trim() ? 'Text accepted' : 'Enter text')
                                "
                            >
                                <ui-icon [icon]="sendIcon" />
                            </button>
                        </ui-input-group-addon>
                    </ui-input-group>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-states">
                    <h3 class="text-sm font-medium">Invalid, disabled and loading states</h3>
                    <form (submit)="validateEmail($event)" class="space-y-2">
                        <label uiLabel for="ig-email">Email address</label>
                        <ui-input-group [size]="selectedSize()">
                            <input
                                uiInputGroupInput
                                id="ig-email"
                                type="email"
                                [formControl]="email"
                                [attr.aria-invalid]="
                                    email.invalid && validationShown() ? 'true' : null
                                "
                                [attr.aria-describedby]="
                                    email.invalid && validationShown() ? 'ig-email-error' : null
                                "
                            />
                            <ui-input-group-addon>
                                <ui-icon [icon]="mailIcon" />
                            </ui-input-group-addon>
                            <ui-input-group-addon align="inline-end">
                                <button uiInputGroupButton type="submit" variant="secondary">
                                    Validate
                                </button>
                            </ui-input-group-addon>
                        </ui-input-group>
                        @if (email.invalid && validationShown()) {
                            <p id="ig-email-error" class="text-xs text-destructive">
                                Enter a valid email address.
                            </p>
                        }
                    </form>
                    <ui-input-group [size]="selectedSize()">
                        <input
                            uiInputGroupInput
                            disabled
                            value="Disabled input"
                            aria-label="Disabled input"
                        />
                        <ui-input-group-addon><ui-icon [icon]="searchIcon" /></ui-input-group-addon>
                        <ui-input-group-addon align="inline-end">
                            <button uiInputGroupButton disabled>Search</button>
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group [size]="selectedSize()" aria-busy="true">
                        <input
                            uiInputGroupInput
                            readonly
                            placeholder="Saving changes…"
                            aria-label="Input while saving"
                        />
                        <ui-input-group-addon align="inline-end">
                            <ui-spinner size="xs" label="Saving" />
                        </ui-input-group-addon>
                    </ui-input-group>
                </section>

                <section class="min-w-0 space-y-3" data-example="ig-rtl">
                    <h3 class="text-sm font-medium">RTL direction</h3>
                    <div dir="rtl" class="space-y-3">
                        <ui-input-group [size]="selectedSize()">
                            <input uiInputGroupInput placeholder="بحث…" aria-label="بحث" />
                            <ui-input-group-addon>
                                <ui-icon [icon]="searchIcon" />
                            </ui-input-group-addon>
                            <ui-input-group-addon align="inline-end">١٢ نتيجة</ui-input-group-addon>
                        </ui-input-group>
                        <ui-input-group [size]="selectedSize()">
                            <input
                                uiInputGroupInput
                                dir="ltr"
                                inputmode="decimal"
                                placeholder="0.00"
                                class="text-end"
                                aria-label="المبلغ"
                            />
                            <ui-input-group-addon>
                                <ui-input-group-text>$</ui-input-group-text>
                            </ui-input-group-addon>
                            <ui-input-group-addon align="inline-end">
                                <ui-input-group-text>USD</ui-input-group-text>
                            </ui-input-group-addon>
                        </ui-input-group>
                    </div>
                </section>
            </div>
            <div class="mt-8 flex flex-wrap items-center gap-3">
                <button
                    uiButton
                    variant="outline"
                    [attr.aria-pressed]="dark()"
                    (click)="dark.set(!dark())"
                >
                    Dark Input Group theme
                </button>
                <p role="status" class="min-w-0 text-sm text-muted-foreground">{{ status() }}</p>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputGroupExamplesComponent {
    private readonly clipboard = inject(Clipboard);
    protected readonly selectedSize = signal<UiInputSize>('default');
    protected readonly sizes: readonly { readonly value: UiInputSize; readonly label: string }[] = [
        { value: 'xs', label: 'XS · 28 px' },
        { value: 'sm', label: 'SM · 32 px' },
        { value: 'default', label: 'Standard · 40 px' },
        { value: 'lg', label: 'LG · 48 px' },
        { value: 'xl', label: 'XL · 56 px' },
    ];
    protected readonly dark = signal(false);
    protected readonly favorite = signal(false);
    protected readonly status = signal('Example actions appear here.');
    protected readonly validationShown = signal(true);
    protected readonly searchScope = signal('Everywhere');
    protected readonly searchScopes: readonly string[] = ['Everywhere', 'Files', 'Team'];
    protected readonly buttonSizes: readonly UiInputGroupButtonSize[] = [
        'default',
        'icon',
        'xs',
        'sm',
        'icon-xs',
        'icon-sm',
    ];
    protected readonly publicUrl = 'https://iexexchanger.com';
    protected readonly comment = new FormControl('', { nonNullable: true });
    protected readonly code = new FormControl("console.log('Hello, world!');", {
        nonNullable: true,
    });
    protected readonly email = new FormControl('invalid', {
        nonNullable: true,
        validators: [Validators.required, Validators.email],
    });
    protected readonly searchIcon = Search;
    protected readonly mailIcon = Mail;
    protected readonly cardIcon = CreditCard;
    protected readonly checkIcon = Check;
    protected readonly copyIcon = Copy;
    protected readonly starIcon = Star;
    protected readonly infoIcon = Info;
    protected readonly plusIcon = Plus;
    protected readonly chevronIcon = ChevronDown;
    protected readonly codeIcon = Code;
    protected readonly sendIcon = ArrowUp;

    /**
     * Passes the theme to the menu portal outside the example container. Limits the menu to the
     * viewport width on mobile.
     */
    protected readonly menuClass = computed<string>(() => {
        return `${this.dark() ? 'dark ' : ''}w-40 max-w-[calc(100vw-2rem)]`;
    });

    /**
     * Reports the local action in an accessible status region. Example data stays on the page.
     *
     * @param message Feedback to show the user.
     */
    protected record(message: string): void {
        this.status.set(message);
    }

    /**
     * Copies text with the Angular CDK Clipboard service and reports failed writes in the
     * status region.
     *
     * @param value Link or editor text.
     */
    protected copy(value: string): void {
        this.record(this.clipboard.copy(value) ? 'Copied to clipboard' : 'Unable to copy text');
    }

    /**
     * Displays the query locally and offers a hint for empty input.
     *
     * @param value Current value of the native input.
     */
    protected search(value: string): void {
        this.record(value.trim() ? `Search: ${value.trim()}` : 'Enter a search query');
    }

    /**
     * Handles a multiline comment through native form submission. Rejects whitespace-only
     * messages and prevents page reloads.
     *
     * @param event Form submission event.
     */
    protected submitComment(event: Event): void {
        event.preventDefault();
        this.record(this.comment.value.trim() ? 'Comment accepted' : 'Add a comment');
    }

    /**
     * Updates the error display from a typed FormControl. The input's aria-invalid state drives
     * styling for the entire group.
     *
     * @param event Address validation form submission.
     */
    protected validateEmail(event: Event): void {
        event.preventDefault();
        this.validationShown.set(true);
        this.record(this.email.valid ? 'Address is valid' : 'Check your email address');
    }
}
