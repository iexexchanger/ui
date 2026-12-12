import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { UiAspectRatioComponent } from '@ui/components/aspect-ratio';

/**
 * Use focusable content to detect node replacement or focus loss when the aspect ratio changes.
 */
@Component({
    imports: [UiAspectRatioComponent],
    template: `
        <ui-aspect-ratio [ratio]="proportion()" [clip]="clip()" class="rounded-lg">
            <button type="button">Открыть</button>
        </ui-aspect-ratio>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class AspectRatioHost {
    readonly proportion = signal(16 / 9);
    readonly clip = signal(false);
}

it('reserves space and preserves content across orientation changes', async () => {
    const fixture = TestBed.createComponent(AspectRatioHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const box = root.querySelector<HTMLElement>('ui-aspect-ratio');
    const button = root.querySelector('button');
    expect(Number(box?.style.aspectRatio)).toBeCloseTo(16 / 9);
    expect(box?.classList.contains('rounded-lg')).toBe(true);
    expect(box?.classList.contains('overflow-hidden')).toBe(false);
    expect(button?.textContent).toBe('Открыть');

    button?.focus();
    await fixture.whenStable();
    expect(document.activeElement).toBe(button);
    fixture.componentInstance.proportion.set(3 / 4);
    fixture.componentInstance.clip.set(true);
    await fixture.whenStable();
    expect(box?.style.aspectRatio).toBe('0.75');
    expect(box?.classList.contains('overflow-hidden')).toBe(true);
    expect(root.querySelector('button')).toBe(button);
    expect(document.activeElement).toBe(button);
});

it('renders a square until a valid ratio is available', async () => {
    const fixture = TestBed.createComponent(UiAspectRatioComponent);
    const box: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    expect(box.style.aspectRatio).toBe('1');
    for (const ratio of [0, -4, Number.NaN, Number.POSITIVE_INFINITY]) {
        fixture.componentRef.setInput('ratio', ratio);
        await fixture.whenStable();
        expect(box.style.aspectRatio).toBe('1');
    }
    fixture.componentRef.setInput('ratio', '1.25');
    fixture.componentRef.setInput('clip', 'false');
    await fixture.whenStable();
    expect(box.style.aspectRatio).toBe('1.25');
    expect(box.classList.contains('overflow-hidden')).toBe(false);
});
