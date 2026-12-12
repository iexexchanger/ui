import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { ChevronRight, Package, SlidersHorizontal } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import { UiCardComponent } from '@ui/components/card';
import {
    UiCollapsibleComponent,
    UiCollapsibleContentComponent,
    UiCollapsibleTriggerDirective,
} from '@ui/components/collapsible';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiResponsiveOverlayComponent,
    UiResponsiveOverlayContentDirective,
    UiResponsiveOverlayTriggerDirective,
} from '@ui/components/responsive-overlay';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Filters release notes by title. Popover and Drawer share a draft so resizing preserves input.
 * Closing without confirmation leaves the list unchanged.
 */
@Component({
    selector: 'iex-responsive-overlay-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiIconComponent,
        UiButtonComponent,
        UiCardComponent,
        UiCollapsibleComponent,
        UiCollapsibleContentComponent,
        UiCollapsibleTriggerDirective,
        UiInputDirective,
        UiLabelDirective,
        UiResponsiveOverlayComponent,
        UiResponsiveOverlayContentDirective,
        UiResponsiveOverlayTriggerDirective,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Responsive Overlay"
            description="Filter releases in a popover on desktop or a drawer on mobile."
            packageName="@ui/components/responsive-overlay"
        >
            <section
                uiCard
                class="releases mx-auto w-full max-w-[30rem] gap-0 border border-border pt-4 pb-2 ring-0"
            >
                <header class="flex flex-wrap items-center justify-between gap-2 pb-4">
                    <h3 class="text-xl font-semibold tracking-tight">Releases</h3>
                    <ui-responsive-overlay
                        [(open)]="opened"
                        [breakpoint]="1024"
                        panelLabel="Filter releases"
                        popoverAlign="end"
                        popoverClass="p-0"
                        [popoverSideOffset]="8"
                        drawerShowCloseButton
                    >
                        <button
                            type="button"
                            uiButton
                            uiResponsiveOverlayTrigger
                            variant="outline"
                            size="lg"
                            class="filter-trigger gap-3 px-4 text-[0.9375rem]"
                        >
                            <ui-icon [icon]="icons.filter" aria-hidden="true" />
                            Filter releases
                        </button>
                        <ng-template uiResponsiveOverlayContent>
                            <form class="grid gap-4 p-4" (submit)="apply($event)">
                                <label uiLabel class="grid gap-2.5">
                                    Release name
                                    <input
                                        #query
                                        uiInput
                                        type="search"
                                        data-responsive-focus="search"
                                        [value]="draft()"
                                        (input)="draft.set(query.value)"
                                        placeholder="Search releases"
                                    />
                                </label>
                                <button
                                    type="submit"
                                    uiButton
                                    data-apply-filter
                                    data-responsive-focus="apply"
                                >
                                    Apply filter
                                </button>
                            </form>
                        </ng-template>
                    </ui-responsive-overlay>
                </header>

                <div
                    [class]="applied() ? 'flex items-center justify-between gap-2 pb-3' : 'sr-only'"
                >
                    <p
                        class="min-w-0 text-sm wrap-anywhere text-muted-foreground rtl:text-right"
                        role="status"
                    >
                        @if (!applied()) {
                            Showing all releases. {{ matches().length }} found.
                        } @else if (matches().length) {
                            {{ matches().length }} found for “{{ applied() }}”.
                        } @else {
                            No matching releases for “{{ applied() }}”.
                        }
                    </p>
                    @if (applied()) {
                        <button uiButton type="button" variant="link" size="sm" (click)="clear()">
                            Clear filter
                        </button>
                    }
                </div>

                <ul aria-label="Matching releases" role="list">
                    @for (release of matches(); track release.name) {
                        <li uiCollapsible class="border-t border-border">
                            <button
                                type="button"
                                uiButton
                                uiCollapsibleTrigger
                                variant="ghost"
                                class="release-row h-auto min-h-12 w-full justify-start gap-4 px-2 py-2 text-start text-[0.9375rem] whitespace-normal"
                            >
                                <ui-icon
                                    [icon]="icons.package"
                                    aria-hidden="true"
                                    class="[&>svg]:size-[1.125rem]!"
                                />
                                <span class="min-w-0 flex-1">{{ release.name }}</span>
                                <ui-icon
                                    [icon]="icons.chevron"
                                    aria-hidden="true"
                                    class="chevron transition-transform motion-reduce:transition-none"
                                />
                            </button>
                            <ui-collapsible-content class="ui-collapsible-animated">
                                <p
                                    class="release-notes pt-1 pe-6 pb-4 ps-11 text-sm leading-relaxed text-muted-foreground rtl:text-right"
                                >
                                    {{ release.notes }}
                                </p>
                            </ui-collapsible-content>
                        </li>
                    }
                </ul>
            </section>
        </iex-example-card>
    `,
    styles: `
        .releases {
            container: releases / inline-size;
            padding-inline: clamp(0.75rem, 5cqi, 1.25rem);
            box-shadow: var(--demo-shadow);
        }

        .release-notes,
        [role='status'] {
            unicode-bidi: plaintext;
        }

        .chevron:dir(rtl) {
            transform: rotate(180deg);
        }

        .release-row[aria-expanded='true'] .chevron {
            transform: rotate(90deg);
        }

        @container releases (width < 16rem) {
            h3 {
                font-size: 1.125rem;
            }

            .filter-trigger {
                padding-inline: 0.5rem;
                gap: 0.375rem;
                font-size: 0.875rem;
            }

            .release-row {
                gap: 0.625rem;
                padding-inline: 0.25rem;
                font-size: 0.875rem;
            }

            .release-notes {
                padding-inline-start: 2rem;
            }
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResponsiveOverlayDetailedExamplesComponent {
    private readonly trigger = viewChild.required(UiResponsiveOverlayTriggerDirective);
    protected readonly icons = {
        filter: SlidersHorizontal,
        package: Package,
        chevron: ChevronRight,
    };
    protected readonly opened = signal(false);
    protected readonly draft = signal('');
    protected readonly applied = signal('');

    private readonly releases = [
        {
            name: 'Spring release',
            notes: 'The calendar now supports date ranges and shortcuts for common periods.',
        },
        {
            name: 'Autumn release',
            notes: 'Saved views remember which table columns and filters you use.',
        },
        {
            name: 'Accessibility patch',
            notes: 'Improved keyboard navigation returns focus to the trigger when a dialog closes.',
        },
    ];

    /**
     * Matches titles case-insensitively and ignores hidden note bodies. Matching rows retain
     * their expansion state.
     */
    protected readonly matches = computed(() => {
        const term = this.applied().toLowerCase();
        return this.releases.filter((release) => release.name.toLowerCase().includes(term));
    });

    /**
     * Applies the draft on native form submission by button or Enter.
     * @param event Submission from the current panel. Cancel the default navigation.
     */
    protected apply(event: SubmitEvent): void {
        event.preventDefault();
        this.applied.set(this.draft().trim());
        this.opened.set(false);
    }

    /**
     * Clears the query from the list and both forms. Move focus to the persistent filter button
     * before removing the reset action.
     */
    protected clear(): void {
        this.trigger().element.nativeElement.focus({ preventScroll: true });
        this.draft.set('');
        this.applied.set('');
    }
}
