import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { UiTextareaDirective } from '@ui/components/textarea';

/** Control geometry notifications because jsdom cannot calculate dimensions. */
class TestResizeObserver implements ResizeObserver {
    static instances: TestResizeObserver[] = [];
    private target: Element | null = null;
    disconnected = false;

    constructor(private readonly callback: ResizeObserverCallback) {
        TestResizeObserver.instances.push(this);
    }

    observe(target: Element): void {
        this.target = target;
    }

    unobserve(target: Element): void {
        if (this.target === target) {
            this.target = null;
        }
    }

    disconnect(): void {
        this.target = null;
        this.disconnected = true;
    }

    resize(width: number, height: number): void {
        if (!this.target) {
            throw new Error('Missing observed field.');
        }
        const size: ResizeObserverSize = { inlineSize: width, blockSize: height };
        this.callback([{
            target: this.target,
            contentRect: new DOMRect(0, 0, width, height),
            borderBoxSize: [size],
            contentBoxSize: [size],
            devicePixelContentBoxSize: [size],
        }], this);
    }
}

@Component({
    imports: [UiTextareaDirective, ReactiveFormsModule],
    template: `
        <textarea uiTextarea [autosize]="autosize()" [autosizeMinRows]="minRows()" [formControl]="control"></textarea>
    `,
})
class TextareaHostComponent {
    readonly control = new FormControl('', { nonNullable: true });
    readonly autosize = signal(true);
    readonly minRows = signal<number | null>(null);
}

async function createTextarea() {
    const fixture = TestBed.createComponent(TextareaHostComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const textarea = root.querySelector('textarea');
    const observer = TestResizeObserver.instances.at(-1);
    if (!textarea || !observer) {
        throw new Error('Missing field or observer.');
    }
    return { fixture, textarea, observer };
}

describe('Textarea height measurement', () => {
    beforeEach(() => {
        TestResizeObserver.instances = [];
        vi.stubGlobal('ResizeObserver', TestResizeObserver);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('combines input and form notifications into one measurement', async () => {
        const { fixture, textarea } = await createTextarea();
        const styles = vi.spyOn(window, 'getComputedStyle');
        textarea.value = 'Новый текст';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('Новый текст');
        expect(styles.mock.calls.filter(([element]) => element === textarea)).toHaveLength(1);
    });

    it('measures the final value after a series of writes and skips unchanged text', async () => {
        const { fixture, textarea } = await createTextarea();
        const styles = vi.spyOn(window, 'getComputedStyle');
        fixture.componentInstance.control.setValue('Первая версия');
        fixture.componentInstance.control.setValue('Вторая версия');
        fixture.componentInstance.control.setValue('Итоговая версия');
        await fixture.whenStable();
        expect(textarea.value).toBe('Итоговая версия');
        expect(styles.mock.calls.filter(([element]) => element === textarea)).toHaveLength(1);

        styles.mockClear();
        fixture.componentInstance.control.setValue('Итоговая версия');
        await fixture.whenStable();
        expect(styles).not.toHaveBeenCalled();
    });

    it('responds to width changes and ignores its own height changes', async () => {
        const { fixture, textarea, observer } = await createTextarea();
        observer.resize(300, 80);
        await fixture.whenStable();
        const styles = vi.spyOn(window, 'getComputedStyle');

        observer.resize(300, 160);
        await fixture.whenStable();
        expect(styles).not.toHaveBeenCalled();
        observer.resize(250, 160);
        await fixture.whenStable();
        expect(styles.mock.calls.filter(([element]) => element === textarea)).toHaveLength(1);
    });

    it('recalculates geometry even when the form value matches', async () => {
        const { fixture, textarea, observer } = await createTextarea();
        const styles = vi.spyOn(window, 'getComputedStyle');
        observer.resize(240, 80);
        fixture.componentInstance.control.setValue('');
        fixture.componentInstance.minRows.set(4);
        await fixture.whenStable();
        expect(styles.mock.calls.filter(([element]) => element === textarea)).toHaveLength(1);
    });

    it('cancels pending measurement when disabled and resumes it when reenabled', async () => {
        const { fixture, textarea, observer } = await createTextarea();
        const styles = vi.spyOn(window, 'getComputedStyle');
        fixture.componentInstance.control.setValue('Отложенное изменение');
        fixture.componentInstance.autosize.set(false);
        await fixture.whenStable();
        expect(styles).not.toHaveBeenCalled();
        expect(observer.disconnected).toBe(true);
        expect(textarea.style.height).toBe('');
        expect(textarea.style.overflowY).toBe('');

        fixture.componentInstance.autosize.set(true);
        await fixture.whenStable();
        expect(styles.mock.calls.filter(([element]) => element === textarea)).toHaveLength(1);
        expect(textarea.style.height).not.toBe('');
    });

    it('cancels measurement and disconnects the observer on destroy', async () => {
        const { fixture, observer } = await createTextarea();
        const styles = vi.spyOn(window, 'getComputedStyle');
        fixture.componentInstance.control.setValue('Отложенное изменение');
        fixture.destroy();
        await fixture.whenStable();
        expect(styles).not.toHaveBeenCalled();
        expect(observer.disconnected).toBe(true);
    });
});
