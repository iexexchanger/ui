import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDraftValueDirective } from '@ui/utils/draft-value.directive';

/**
 * Reproduce a radio group whose live selection no longer follows defaultChecked.
 * An earlier checked write makes the group dirty in Firefox. Assign the live state
 * before the default here so the same ordering is observable in a DOM test.
 */
@Component({
    imports: [UiDraftValueDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form>
            <input type="radio" name="plan" value="first" [uiDraftValue]="!second()" />
            <input
                type="radio"
                name="plan"
                value="second"
                [checked]="false"
                [defaultChecked]="true"
                [uiDraftValue]="second()"
            />
        </form>
    `,
})
class DraftSelectionHost {
    readonly second = signal(true);
}

describe('UiDraftValueDirective', () => {
    it('distinguishes a client reset default from an edit made before hydration', async () => {
        const fixture = TestBed.createComponent(DraftSelectionHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const form = host.querySelector('form');
        if (!form) throw new Error('Expected a form.');
        expect(new FormData(form).getAll('plan')).toEqual(['second']);

        fixture.componentInstance.second.set(false);
        await fixture.whenStable();
        expect(new FormData(form).getAll('plan')).toEqual(['first']);

        form.reset();
        await fixture.whenStable();
        expect(new FormData(form).getAll('plan')).toEqual(['second']);
    });
});
