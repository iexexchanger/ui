import type { SimpleChanges } from '@angular/core';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterNextRender,
    booleanAttribute,
    computed,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
} from '@angular/core';
import { CalendarDate } from '@internationalized/date';
import { preventUiDefault } from '../../utils/activation';
import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { UiRegionBindings } from '../../utils/locale';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { UiButtonComponent } from '../button/button.component';
import type { UiCalendarSelection } from '../calendar/calendar.types';
import { UiTimeInputDirective } from '../time-input/time-input.directive';
import { UiDatePickerComponent } from './date-picker.component';
import { resolveRangeEndpoint } from './date-time-range';
import type { UiRangeEndpoint } from './date-time-range';

/**
 * The host can provide labels in its own locale without changing the resolution policy.
 */
export interface UiDateTimeRangeLabels {
    readonly start: string;
    readonly end: string;
    readonly date: string;
    readonly time: string;
    readonly review: string;
    readonly confirm: string;
    readonly repeated: string;
    readonly skipped: string;
    readonly invalid: string;
    readonly reversed: string;
}

/**
 * A confirmed selection consists of two ISO dates or two ISO instants. The latter retain the
 * user's chosen display time zone for downstream review.
 */
export type UiConfirmedRange =
    | { readonly kind: 'date'; readonly start: string; readonly end: string }
    | {
          readonly kind: 'instant';
          readonly start: string;
          readonly end: string;
          readonly timeZone: string;
      };

type Side = 'start' | 'end';
type Choice = 'earlier' | 'later';

/**
 * Extracts the currently selected instant, deferring ambiguous times until the user explicitly
 * chooses one of the two options.
 */
function resolvedValue(endpoint: UiRangeEndpoint, choice: Choice | null): string | null {
    switch (endpoint.kind) {
        case 'date':
            return endpoint.date;
        case 'instant':
            return endpoint.instant;
        case 'ambiguous':
            return choice ? endpoint[choice] : null;
        default:
            return null;
    }
}

/**
 * Composes two calendar editors and native time inputs. Resolution is explicit for repeated
 * wall times. Editing either endpoint invalidates a prior review before confirmation.
 * Review and confirmation share one tab stop and require separate activations.
 */
@Component({
    selector: 'ui-date-time-range',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        UiDraftValueDirective,
        UiButtonComponent,
        UiTimeInputDirective,
        UiDatePickerComponent,
    ],
    host: { 'data-slot': 'date-time-range', class: 'grid min-w-0 gap-3' },
    template: `
        @for (side of sides; track side) {
            <fieldset class="grid min-w-0 gap-2">
                <legend class="text-sm font-medium">{{ labels()[side] }}</legend>
                <ui-date-picker
                    [aria-label]="labels()[side] + ' ' + labels().date"
                    [locale]="effectiveLocale()"
                    [timeZone]="dateOnly() ? 'UTC' : timeZone()"
                    [value]="days[side]()"
                    (valueChange)="setDay(side, $event)"
                />
                @if (!dateOnly()) {
                    <input
                        uiTimeInput
                        type="time"
                        #clock
                        [attr.aria-label]="labels()[side] + ' ' + labels().time"
                        [attr.value]="times[side]()"
                        [uiDraftValue]="times[side]()"
                        (input)="times[side].set(clock.value)"
                    />
                }
                @let endpoint = endpoints[side]();
                @if (endpoint.kind === 'ambiguous') {
                    <p class="text-sm">{{ labels().repeated }}</p>
                    <div class="flex flex-wrap gap-2">
                        @for (choice of choices; track choice) {
                            <button
                                type="button"
                                uiButton
                                size="sm"
                                variant="outline"
                                [attr.aria-pressed]="selection[side]() === choice"
                                (click)="selection[side].set(choice)"
                            >
                                {{ endpoint[choice] }}
                            </button>
                        }
                    </div>
                } @else if (endpoint.kind === 'skipped' || endpoint.kind === 'invalid') {
                    <p role="alert">
                        {{ endpoint.kind === 'skipped' ? labels().skipped : labels().invalid }}
                    </p>
                }
            </fieldset>
        }
        @if (!dateOnly()) {
            <span class="text-sm text-muted-foreground">{{ timeZone() }}</span>
        }
        @if (reversed()) {
            <p role="alert">{{ labels().reversed }}</p>
        }
        @let range = reviewed();
        @if (range) {
            <p role="status" class="break-words">
                <bdi dir="ltr">{{ range.start }} – {{ range.end }}</bdi>
            </p>
        }
        <button
            uiButton
            type="button"
            [disabled]="!candidate()"
            (keydown)="onActionKeydown($event)"
            (click)="activateRange(range)"
        >
            {{ range ? labels().confirm : labels().review }}
        </button>
    `,
})
export class UiDateTimeRangeComponent {
    private readonly regional = new UiRegionBindings();

    /**
     * Preserve an explicit locale, including the original default.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.regional.update(changes);
    }
    /**
     * An IANA identifier such as Europe/Berlin.
     */
    readonly timeZone = input.required<string>();
    /**
     * Required localized labels, including descriptions of time changes.
     */
    readonly labels = input.required<UiDateTimeRangeLabels>();
    /**
     * Calendar display locale, independent of the time zone.
     */
    readonly locale = input('en-US');
    protected readonly effectiveLocale = this.regional.resolve(
        'locale',
        this.locale,
        (region) => region.locale,
    );
    /**
     * Omit all time conversion and return ISO calendar dates when enabled.
     */
    readonly dateOnly = input(false, { transform: booleanAttribute });
    /**
     * First calendar day, including unfinished selections.
     */
    readonly start = model<CalendarDate | null>(null);
    /**
     * Last calendar day, inclusive in date-only mode.
     */
    readonly end = model<CalendarDate | null>(null);
    /**
     * Start clock reading without a time zone or offset.
     */
    readonly startTime = model('');
    /**
     * End clock reading without a time zone or offset.
     */
    readonly endTime = model('');
    /**
     * Fires only after the displayed review is accepted without intervening edits.
     */
    readonly confirmed = output<UiConfirmedRange>();

    protected readonly sides = ['start', 'end'] as const;
    protected readonly choices = ['earlier', 'later'] as const;
    protected readonly days = { start: this.start, end: this.end };
    protected readonly times = { start: this.startTime, end: this.endTime };
    protected readonly endpoints = {
        start: computed(() => this.resolve('start')),
        end: computed(() => this.resolve('end')),
    };
    protected readonly selection = {
        start: linkedSignal<UiRangeEndpoint, Choice | null>({
            source: this.endpoints.start,
            computation: () => null,
        }),
        end: linkedSignal<UiRangeEndpoint, Choice | null>({
            source: this.endpoints.end,
            computation: () => null,
        }),
    };
    private readonly values = computed(() => ({
        start: resolvedValue(this.endpoints.start(), this.selection.start()),
        end: resolvedValue(this.endpoints.end(), this.selection.end()),
    }));
    protected readonly reversed = computed(() => {
        const { start, end } = this.values();
        return !!start && !!end && start > end;
    });
    protected readonly candidate = computed<UiConfirmedRange | null>(() => {
        const { start, end } = this.values();
        if (!start || !end || this.reversed()) return null;
        if (this.dateOnly()) return { kind: 'date', start, end };
        return { kind: 'instant', start, end, timeZone: this.timeZone() };
    });
    protected readonly review = signal<UiConfirmedRange | null>(null);
    protected readonly reviewed = computed(() =>
        this.candidate() === this.review() ? this.review() : null,
    );

    /**
     * Both date pickers handle their own native resets. Reset the associated clocks, repeated
     * time decisions and review in the same task cycle. Mirror clock values to the value
     * attribute so the browser also retains an unchanged clock when Angular skips a write.
     */
    constructor() {
        const scheduler = new UiNativeResetScheduler();
        const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        afterNextRender(() => {
            const startTime = this.startTime();
            const endTime = this.endTime();
            scheduler.bind(
                () => host.closest('form'),
                () => {
                    this.startTime.set(startTime);
                    this.endTime.set(endTime);
                    this.selection.start.set(null);
                    this.selection.end.set(null);
                    this.review.set(null);
                },
                host,
            );
        });
    }

    /**
     * Converts just one side of the current draft. No conversion is performed in date-only mode.
     */
    private resolve(side: Side): UiRangeEndpoint {
        return resolveRangeEndpoint(
            this.days[side]()?.toString() ?? '',
            this.dateOnly() ? null : this.times[side](),
            this.timeZone(),
        );
    }

    /**
     * A single-selection calendar can set a day or clear the selection.
     */
    protected setDay(side: Side, day: UiCalendarSelection): void {
        if (day === null || day instanceof CalendarDate) this.days[side].set(day);
    }

    /**
     * A held Enter key generates another native click after the label changes.
     * Require a fresh press so the user can read the range before accepting it.
     */
    protected onActionKeydown(event: KeyboardEvent): void {
        if (event.key === 'Enter' && event.repeat && !event.isComposing) {
            preventUiDefault(event);
        }
    }

    /**
     * Keep one button focused across both steps. Events received before the next
     * render still belong to the visible step, even if the draft has changed.
     *
     * @param displayed Range shown for confirmation, or null on the review step.
     */
    protected activateRange(displayed: UiConfirmedRange | null): void {
        if (displayed) {
            this.confirm();
        } else {
            this.review.set(this.candidate());
        }
    }

    /**
     * Consume the reviewed state before notifying the host so a second activation needs review.
     */
    protected confirm(): void {
        const candidate = this.reviewed();
        if (!candidate) return;
        this.review.set(null);
        this.confirmed.emit(candidate);
    }
}
