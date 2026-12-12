import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiColorPickerComponent } from '@ui/components/color-picker';
import { UiColorPickerEyedropper } from './color-picker-eyedropper';

/**
 * Keep requests under test control after cancellation to simulate late responses without timers or
 * screen sampling.
 */
interface ScreenRequest {
    readonly signal: AbortSignal;
    readonly resolve: (value: unknown) => void;
    readonly reject: (reason: unknown) => void;
}

const requests: ScreenRequest[] = [];

/**
 * Stub only the browser EyeDropper API.
 */
class ScreenPicker {
    /**
     * Let the test resolve the user’s selection.
     *
     * @param options Cancellation signal from the picker instance.
     * @returns Result of the current browser request.
     */
    open(options: { signal: AbortSignal }): Promise<unknown> {
        return new Promise((resolve, reject) =>
            requests.push({ signal: options.signal, resolve, reject }),
        );
    }
}

/**
 * Scope the eyedropper to one component instance. Template observations verify zoneless Angular
 * notifications.
 */
@Component({
    template:
        '@if (picker.available()) { <button [disabled]="picker.pending()">Pick</button> } @if (picker.failed()) { Error }',
})
class PickerHost {
    readonly accept = vi.fn<(hex: string) => void>();
    readonly picker = new UiColorPickerEyedropper(this.accept);
}

beforeEach(() => {
    requests.length = 0;
    vi.stubGlobal('EyeDropper', ScreenPicker);
});

afterEach(() => vi.unstubAllGlobals());

/**
 * A standalone palette selection does not write back to the input. A late system response must
 * preserve both that choice and uncommitted text.
 */
it.each([
    { action: 'образец', visible: '#123456', committed: '#123456' },
    { action: 'черновик', visible: '#45', committed: '#000000' },
])(
    'preserves a newer $action when the eyedropper responds late',
    async ({ action, visible, committed }) => {
        const fixture = TestBed.createComponent(UiColorPickerComponent);
        fixture.componentRef.setInput('swatches', ['#123456']);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const tool = root.querySelector<HTMLButtonElement>('[data-slot="color-picker-eyedropper"]');
        const swatch = root.querySelector<HTMLButtonElement>('[data-slot="color-picker-swatch"]');
        const field = root.querySelector<HTMLInputElement>('[data-slot="color-picker-hex"]');
        if (!tool || !swatch || !field) throw new Error('Missing color picker controls.');
        tool.click();
        await fixture.whenStable();
        expect(requests).toHaveLength(1);
        if (action === 'образец') {
            swatch.click();
        } else {
            field.value = '#45';
            field.dispatchEvent(new Event('input'));
        }
        await fixture.whenStable();
        expect(field.value).toBe(visible);
        requests[0].resolve({ sRGBHex: '#ee9988' });
        await fixture.whenStable();
        expect(field.value).toBe(visible);
        expect(fixture.componentInstance.value()).toBe(committed);
        expect(requests[0].signal.aborted).toBe(true);
        expect(tool.hasAttribute('aria-busy')).toBe(false);
    },
);

describe('Color picker eyedropper', () => {
    it('reports availability only after the first browser render', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        const { picker } = fixture.componentInstance;
        expect(picker.available()).toBe(false);
        await fixture.whenStable();
        expect(picker.available()).toBe(true);
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('button')).not.toBeNull();
        expect(requests).toHaveLength(0);
    });

    it.each(['server', 'unsupported'])('skips selection in %s', async (platform) => {
        if (platform === 'server') TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        else vi.stubGlobal('EyeDropper', undefined);
        const fixture = TestBed.createComponent(PickerHost);
        await fixture.whenStable();
        const { picker } = fixture.componentInstance;
        picker.pick();
        await fixture.whenStable();
        expect(picker.available()).toBe(false);
        expect(picker.pending()).toBe(false);
        expect(picker.failed()).toBe(false);
        expect(requests).toHaveLength(0);
    });

    it('emits one selection and clears the pending state on response', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        await fixture.whenStable();
        const { picker, accept } = fixture.componentInstance;
        picker.pick();
        picker.pick();
        await fixture.whenStable();
        expect(requests).toHaveLength(1);
        expect(picker.pending()).toBe(true);
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('button')?.disabled).toBe(true);
        requests[0].resolve({ sRGBHex: '#123456' });
        await fixture.whenStable();
        expect(accept).toHaveBeenCalledExactlyOnceWith('#123456');
        expect(picker.pending()).toBe(false);
        expect(picker.failed()).toBe(false);
    });

    it('aborts selection and isolates late results from subsequent calls', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        await fixture.whenStable();
        const { picker, accept } = fixture.componentInstance;
        picker.pick();
        picker.cancel();
        picker.pick();
        await fixture.whenStable();
        expect(requests).toHaveLength(2);
        expect(requests[0].signal.aborted).toBe(true);
        expect(requests[1].signal.aborted).toBe(false);
        requests[0].resolve({ sRGBHex: '#aaaaaa' });
        await fixture.whenStable();
        expect(picker.pending()).toBe(true);
        expect(accept).not.toHaveBeenCalled();
        requests[1].resolve({ sRGBHex: '#bbbbbb' });
        await fixture.whenStable();
        expect(accept).toHaveBeenCalledExactlyOnceWith('#bbbbbb');
        expect(picker.pending()).toBe(false);
    });

    it('cancels selection on destruction and ignores late rejection', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        await fixture.whenStable();
        const { picker, accept } = fixture.componentInstance;
        picker.pick();
        await fixture.whenStable();
        fixture.destroy();
        requests[0].reject(new Error('Late failure'));
        picker.pick();
        await fixture.whenStable();
        expect(requests[0].signal.aborted).toBe(true);
        expect(requests).toHaveLength(1);
        expect(accept).not.toHaveBeenCalled();
        expect(picker.pending()).toBe(false);
        expect(picker.failed()).toBe(false);
    });

    it('distinguishes system errors from Escape and clears errors on retry or cancellation', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        await fixture.whenStable();
        const { picker, accept } = fixture.componentInstance;
        picker.pick();
        requests[0].reject(new DOMException('Denied', 'NotAllowedError'));
        await fixture.whenStable();
        expect(picker.failed()).toBe(true);
        expect(picker.pending()).toBe(false);
        picker.pick();
        await fixture.whenStable();
        expect(picker.failed()).toBe(false);
        requests[1].reject(new DOMException('Escape', 'AbortError'));
        await fixture.whenStable();
        expect(picker.failed()).toBe(false);
        expect(picker.pending()).toBe(false);
        picker.pick();
        requests[2].reject(new Error('Operation failed'));
        await fixture.whenStable();
        expect(picker.failed()).toBe(true);
        picker.cancel();
        await fixture.whenStable();
        expect(picker.failed()).toBe(false);
        expect(accept).not.toHaveBeenCalled();
    });

    it.each([null, { sRGBHex: '#ff0' }, { sRGBHex: 'invalid' }])(
        'rejects malformed browser result %j',
        async (result) => {
            const fixture = TestBed.createComponent(PickerHost);
            await fixture.whenStable();
            const { picker, accept } = fixture.componentInstance;
            picker.pick();
            requests[0].resolve(result);
            await fixture.whenStable();
            expect(accept).not.toHaveBeenCalled();
            expect(picker.failed()).toBe(true);
            expect(picker.pending()).toBe(false);
        },
    );
});
