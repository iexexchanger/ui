import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CalendarDate } from '@internationalized/date';
import { resolveRangeEndpoint, UiDateTimeRangeComponent } from '@ui/components/date-picker';

const rangeLabels = {
    start: 'Start',
    end: 'End',
    date: 'day',
    time: 'time',
    review: 'Review',
    confirm: 'Confirm',
    skipped: 'Skipped',
    repeated: 'Select the intended time',
    invalid: 'Invalid',
    reversed: 'Reversed',
};

/**
 * Find the initial action by its visible label in a standalone range or a form.
 * Fail at the lookup if the control is missing instead of skipping the click.
 */
function reviewAction(host: HTMLElement): HTMLButtonElement {
    const button = Array.from(host.querySelectorAll('button')).find(
        (candidate) => candidate.textContent?.trim() === rangeLabels.review,
    );
    if (!button) throw new Error('Missing range action.');
    return button;
}

it('distinguishes a gap, a fold, an invalid zone, and a calendar-only value', () => {
    expect(resolveRangeEndpoint('2026-03-08', '02:30', 'America/New_York')).toEqual({
        kind: 'skipped',
    });
    expect(resolveRangeEndpoint('2026-11-01', '01:30', 'America/New_York')).toEqual({
        kind: 'ambiguous',
        earlier: '2026-11-01T05:30:00.000Z',
        later: '2026-11-01T06:30:00.000Z',
    });
    expect(resolveRangeEndpoint('2026-01-01', '01:00', 'Not/AZone')).toEqual({ kind: 'invalid' });
    expect(resolveRangeEndpoint('2026-01-01', null, 'Pacific/Kiritimati')).toEqual({
        kind: 'date',
        date: '2026-01-01',
    });
});

it('requires an explicit offset choice and invalidates the review on a second edit', async () => {
    const fixture = TestBed.createComponent(UiDateTimeRangeComponent);
    const day = new CalendarDate(2026, 11, 1);
    const inputs = {
        timeZone: 'America/New_York',
        start: day,
        end: day,
        startTime: '01:30',
        endTime: '03:00',
        labels: rangeLabels,
    };
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const options = host.querySelectorAll<HTMLButtonElement>('button[aria-pressed]');
    expect(options).toHaveLength(2);
    options[1].click();
    await fixture.whenStable();
    const review = reviewAction(host);
    expect(review.disabled).toBe(false);
    review.click();
    await fixture.whenStable();
    expect(host.querySelector('[role=status]')?.textContent).toContain('2026-11-01T06:30:00.000Z');
    fixture.componentRef.setInput('endTime', '04:00');
    await fixture.whenStable();
    expect(host.querySelector('[role=status]')).toBeNull();
    expect(options[1].getAttribute('aria-pressed')).toBe('true');
});

/**
 * A native reset must invalidate the review even when the endpoint days are unchanged.
 */
@Component({
    imports: [UiDateTimeRangeComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form>
            <ui-date-time-range
                [labels]="labels"
                timeZone="UTC"
                [start]="day"
                [end]="day"
                startTime="11:00"
                endTime="14:00"
            />
        </form>
    `,
})
class NativeRangeHost {
    readonly day = new CalendarDate(2026, 11, 1);
    readonly labels = rangeLabels;
}

it('restores both clocks and discards the pending review on a native reset', async () => {
    const fixture = TestBed.createComponent(NativeRangeHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const [start, end] = root.querySelectorAll<HTMLInputElement>('input[type="time"]');
    start.value = '12:45';
    start.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    const review = reviewAction(root);
    review.click();
    await fixture.whenStable();
    expect(root.querySelector('[role=status]')?.textContent).toContain('12:45');
    start.form?.reset();
    await fixture.whenStable();
    expect(root.querySelector('[role=status]')).toBeNull();
    expect(start.value).toBe('11:00');
    expect(end.value).toBe('14:00');
});

/**
 * A calendar-only date has no time zone suffix to anchor its direction.
 * Keep the start and end in chronological order as a single run.
 */
it('keeps the date-only review in ISO order inside a right-to-left form', async () => {
    const fixture = TestBed.createComponent(UiDateTimeRangeComponent);
    const host: HTMLElement = fixture.nativeElement;
    host.dir = 'rtl';
    fixture.componentRef.setInput('labels', rangeLabels);
    fixture.componentRef.setInput('timeZone', 'UTC');
    fixture.componentRef.setInput('dateOnly', true);
    fixture.componentRef.setInput('start', new CalendarDate(2026, 3, 10));
    fixture.componentRef.setInput('end', new CalendarDate(2026, 5, 21));
    await fixture.whenStable();
    const review = reviewAction(host);
    expect(review.disabled).toBe(false);
    review.click();
    await fixture.whenStable();
    expect(host.querySelector('[role=status] [dir=ltr]')?.textContent?.trim()).toBe(
        '2026-03-10 – 2026-05-21',
    );
    expect(host.dir).toBe('rtl');
});

/**
 * Reviewing and accepting are separate keyboard actions on a single control.
 * Losing the tab stop in between can skip confirmation altogether.
 */
it('keeps focus on the range action through review and confirmation', async () => {
    const fixture = TestBed.createComponent(NativeRangeHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const button = reviewAction(host);

    button.focus();
    expect(document.activeElement).toBe(button);
    button.click();
    await fixture.whenStable();
    expect(host.querySelector('[role=status]')?.textContent).toContain('11:00');
    expect(document.activeElement).toBe(button);
    expect(button.textContent?.trim()).toBe('Confirm');

    button.click();
    await fixture.whenStable();
    expect(host.querySelector('[role=status]')).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(button.textContent?.trim()).toBe('Review');
});

/**
 * Two events can reach the same action before zoneless rendering updates its
 * label. Neither a second review nor an obsolete confirmation may accept a draft.
 */
it('accepts only the displayed review and consumes it before emitting', async () => {
    const fixture = TestBed.createComponent(UiDateTimeRangeComponent);
    const day = new CalendarDate(2026, 3, 10);
    fixture.componentRef.setInput('labels', rangeLabels);
    fixture.componentRef.setInput('timeZone', 'UTC');
    fixture.componentRef.setInput('start', day);
    fixture.componentRef.setInput('end', day);
    fixture.componentRef.setInput('dateOnly', true);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const button = reviewAction(host);
    const confirmed = vi.fn();
    const subscription = fixture.componentInstance.confirmed.subscribe(confirmed);

    button.click();
    button.click();
    await fixture.whenStable();
    expect(confirmed).not.toHaveBeenCalled();
    expect(button.textContent?.trim()).toBe('Confirm');

    fixture.componentRef.setInput('end', new CalendarDate(2026, 3, 11));
    button.click();
    await fixture.whenStable();
    expect(confirmed).not.toHaveBeenCalled();
    expect(button.textContent?.trim()).toBe('Review');

    button.click();
    await fixture.whenStable();
    expect(button.textContent?.trim()).toBe('Confirm');
    button.click();
    button.click();
    await fixture.whenStable();
    subscription.unsubscribe();
    expect(confirmed).toHaveBeenCalledExactlyOnceWith({
        kind: 'date',
        start: '2026-03-10',
        end: '2026-03-11',
    });
    expect(host.querySelector('[role=status]')).toBeNull();
    expect(button.textContent?.trim()).toBe('Review');
});
