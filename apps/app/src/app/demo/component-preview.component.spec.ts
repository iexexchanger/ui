import { Component, type OnDestroy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ComponentPreviewComponent } from '@demo/component-preview.component';
import { COMPONENT_PREVIEW_LOADERS } from '@demo/previews/preview-loaders';
import type { PreviewLoaders } from '@demo/previews/preview-loading';

@Component({ selector: 'test-first-preview', template: '<span>First preview</span>' })
class FirstPreviewComponent implements OnDestroy {
    static destroyed = 0;

    ngOnDestroy(): void {
        FirstPreviewComponent.destroyed += 1;
    }
}

@Component({ selector: 'test-second-preview', template: '<span>Second preview</span>' })
class SecondPreviewComponent {}

describe('Lazy preview container', () => {
    afterEach(() => {
        // resetTestingModule destroys the remaining outlet. Finish that teardown before
        // resetting the counter for the next test.
        TestBed.resetTestingModule();
        FirstPreviewComponent.destroyed = 0;
    });

    function setup(loaders: PreviewLoaders) {
        TestBed.configureTestingModule({
            providers: [{ provide: COMPONENT_PREVIEW_LOADERS, useValue: loaders }],
        });
        const fixture = TestBed.createComponent(ComponentPreviewComponent);
        fixture.componentRef.setInput('name', 'first');
        fixture.detectChanges();
        return fixture;
    }

    it('offers a retry after a load error and creates the component on success', async () => {
        const load = vi
            .fn()
            .mockRejectedValueOnce(new Error('Offline'))
            .mockResolvedValueOnce(FirstPreviewComponent);
        const fixture = setup({ first: load });
        await fixture.whenStable();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
        fixture.nativeElement.querySelector('button').click();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(load).toHaveBeenCalledTimes(2);
        expect(fixture.nativeElement.textContent).toContain('First preview');
        expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    });

    it('destroys the previous preview when the name changes and the current one when the page closes', async () => {
        const fixture = setup({
            first: () => Promise.resolve(FirstPreviewComponent),
            second: () => Promise.resolve(SecondPreviewComponent),
        });
        await fixture.whenStable();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('First preview');
        fixture.componentRef.setInput('name', 'second');
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Second preview');
        expect(FirstPreviewComponent.destroyed).toBe(1);
        fixture.componentRef.setInput('name', 'first');
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        fixture.destroy();
        expect(FirstPreviewComponent.destroyed).toBe(2);
    });
});
