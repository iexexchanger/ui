import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiInputDirective, provideUiInputDefaults } from '@ui/components/input';
import { provideUiDevtools } from '@ui/integrations/devtools';
import { UiDevtoolsComponent } from '@ui/integrations/devtools/devtools.component';
import { registerUiLayer } from '@ui/core/overlay';

/**
 * The inspection target contains both a password and a deliberate accessibility issue.
 */
@Component({
    imports: [UiInputDirective, UiDevtoolsComponent],
    providers: [provideUiInputDefaults({ uiSize: 'sm' }, 'editor')],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section>
            <input uiInput type="password" aria-describedby="missing" value="private-draft" />
            <select>
                <option>First choice</option>
            </select>
            <label for="notes">Notes</label>
            <textarea id="notes"></textarea>
        </section>
        <ui-devtools />
    `,
})
class InspectionHost {}

describe('Development inspection', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('checks native labels without treating option contents as the name of a select', async () => {
        TestBed.configureTestingModule({ providers: provideUiDevtools() });
        const fixture = TestBed.createComponent(InspectionHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const inspector = root.querySelector('ui-devtools');
        root.querySelector('select')?.focus();
        await vi.waitFor(() => expect(inspector?.textContent).toContain('select ·'));
        expect(inspector?.textContent).toContain('Check accessible name');
        root.querySelector('textarea')?.focus();
        await vi.waitFor(() => expect(inspector?.textContent).toContain('textarea ·'));
        expect(inspector?.textContent).not.toContain('Check accessible name');
    });

    it('reports origin and focus ownership without exposing the field value', async () => {
        TestBed.configureTestingModule({ providers: provideUiDevtools() });
        const fixture = TestBed.createComponent(InspectionHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = root.querySelector('input');
        const panel = root.querySelector('section');
        if (!input || !panel) throw new Error('Missing inspection target');
        const release = registerUiLayer(panel);
        try {
            input.focus();
            await vi.waitFor(() => expect(root.textContent).toContain('editor'));
            expect(root.textContent).toContain('uiSize · sm');
            expect(root.textContent).toContain('Broken aria-describedby');
            expect(root.textContent).toContain('#1 section · focus');
            expect(root.textContent).not.toContain('private-draft');
        } finally {
            release();
            fixture.destroy();
        }
    });
});
