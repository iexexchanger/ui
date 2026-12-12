import { Component, PLATFORM_ID, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { UiFilePickerDirective } from '@ui/components/file-picker';

/**
 * Let the consumer own the native input and record each operation as an upload form would.
 */
@Component({
    imports: [UiFilePickerDirective],
    template: `
        <fieldset [disabled]="fieldsetDisabled()">
            <div [uiFilePicker]="useReplacement() ? replacement : field" [disabled]="disabled()" #picker="uiFilePicker"
                [class.active]="picker.dragging()" (filesSelected)="selections.push($event)"
                (draggingChange)="dragStates.push($event)" aria-label="Добавить файлы">
                <span>Добавить файлы</span>
                <input #field hidden type="file" accept="image/*" [multiple]="multiple()" [disabled]="disabled()" />
            </div>
            <input #replacement hidden type="file" />
        </fieldset>
    `,
})
class FilePickerHost {
    readonly disabled = signal(false);
    readonly fieldsetDisabled = signal(false);
    readonly multiple = signal(false);
    readonly useReplacement = signal(false);
    readonly selections: (readonly File[])[] = [];
    readonly dragStates: boolean[] = [];
}

/**
 * Create a synchronous browser event with a FileList-like collection for jsdom versions without
 * DragEvent or ClipboardEvent constructors.
 *
 * @param type Drag or clipboard operation.
 * @param files Snapshot of files available at this stage.
 * @param types Types visible even during protected dragover.
 */
function transfer(type: string, files: readonly File[], types = ['Files']): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, type === 'paste' ? 'clipboardData' : 'dataTransfer', {
        value: { files, types },
    });
    return event;
}

describe('UiFilePickerDirective', () => {
    /**
     * Mount the visible region and its field, then wait for Angular to attach listeners.
     *
     * @returns User-facing elements and the form model for checking events.
     */
    async function setup(): Promise<{
        fixture: ComponentFixture<FilePickerHost>;
        host: FilePickerHost;
        zone: HTMLDivElement;
        field: HTMLInputElement;
        label: HTMLSpanElement;
    }> {
        const fixture = TestBed.createComponent(FilePickerHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const zone = root.querySelector('div');
        const field = root.querySelector('input');
        const label = root.querySelector('span');
        if (!zone || !field || !label) throw new Error('Missing file picker zone.');
        return { fixture, host: fixture.componentInstance, zone, field, label };
    }

    it('opens the dialog once on a child text click, Enter, or Space release', async () => {
        const { zone, field, label, fixture } = await setup();
        const click = vi.spyOn(field, 'click');
        label.click();
        expect(click).toHaveBeenCalledTimes(1);
        zone.focus();
        zone.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        zone.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }));
        zone.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
        expect(click).toHaveBeenCalledTimes(2);
        zone.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(click).toHaveBeenCalledTimes(3);
        expect(zone.getAttribute('role')).toBe('button');
        expect(zone.tabIndex).toBe(0);
    });

    it('copies one file list on change and clears the field so the same file can be selected again', async () => {
        const { field, host, fixture } = await setup();
        const file = new File(['a'], 'a.png');
        Object.defineProperty(field, 'files', { value: [file] });
        const clear = vi.spyOn(field, 'value', 'set');
        field.dispatchEvent(new Event('change', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(host.selections).toEqual([[file], [file]]);
        expect(clear.mock.calls).toEqual([[''], ['']]);
    });

    it('forwards all original files once on drop and paste so the app can report format and count errors', async () => {
        const { zone, host, fixture } = await setup();
        const files = [new File(['a'], 'a.png'), new File(['b'], 'b.pdf')];
        for (const type of ['drop', 'paste']) {
            const event = transfer(type, files);
            zone.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        }
        const text = transfer('paste', [], ['text/plain']);
        zone.dispatchEvent(text);
        await fixture.whenStable();
        expect(text.defaultPrevented).toBe(false);
        expect(host.selections).toEqual([files, files]);
    });

    it('forwards a snapshot of multiple selections and skips empty selections on dialog cancellation', async () => {
        const { field, host, fixture } = await setup();
        host.multiple.set(true);
        await fixture.whenStable();
        expect(field.multiple).toBe(true);
        const first = new File(['1'], 'one.png');
        const second = new File(['2'], 'two.png');
        const files = [first, second];
        Object.defineProperty(field, 'files', { value: files });
        field.dispatchEvent(new Event('change'));
        files.length = 0;
        field.dispatchEvent(new Event('change'));
        field.dispatchEvent(new Event('cancel'));
        await fixture.whenStable();
        expect(host.selections).toEqual([[first, second]]);
    });

    it('reads pasted files from items and honors cancellation by an external handler', async () => {
        const { zone, host, fixture } = await setup();
        const image = new File(['image'], 'image.png');
        const paste = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(paste, 'clipboardData', {
            value: { files: [], items: [{ kind: 'file', getAsFile: () => image }] },
        });
        zone.dispatchEvent(paste);
        const canceled = transfer('drop', [image]);
        canceled.preventDefault();
        zone.dispatchEvent(canceled);
        await fixture.whenStable();
        expect(paste.defaultPrevented).toBe(true);
        expect(host.selections).toEqual([[image]]);
    });

    it('keeps the highlight when moving to a child and clears it when disabled', async () => {
        const { zone, label, host, fixture } = await setup();
        zone.dispatchEvent(transfer('dragover', []));
        zone.dispatchEvent(transfer('dragover', []));
        const leave = new MouseEvent('dragleave', { bubbles: true, relatedTarget: label });
        zone.dispatchEvent(leave);
        await fixture.whenStable();
        expect(zone.classList.contains('active')).toBe(true);
        host.disabled.set(true);
        await fixture.whenStable();
        expect(zone.classList.contains('active')).toBe(false);
        expect(host.dragStates).toEqual([true, false]);
        expect(zone.getAttribute('aria-disabled')).toBe('true');
        expect(zone.tabIndex).toBe(-1);
    });

    it('respects a disabled parent fieldset and removes handlers from the previous drop zone', async () => {
        const { zone, field, host, fixture } = await setup();
        const click = vi.spyOn(field, 'click');
        const file = new File(['a'], 'a.png');
        host.fieldsetDisabled.set(true);
        await fixture.whenStable();
        zone.click();
        zone.dispatchEvent(transfer('drop', [file]));
        expect(click).not.toHaveBeenCalled();
        expect(host.selections).toEqual([]);
        host.fieldsetDisabled.set(false);
        await fixture.whenStable();
        fixture.destroy();
        zone.click();
        zone.dispatchEvent(transfer('paste', [file]));
        expect(click).not.toHaveBeenCalled();
        expect(host.selections).toEqual([]);
    });

    it('ignores late change events from a replaced or destroyed field', async () => {
        const { field, host, fixture } = await setup();
        const root: HTMLElement = fixture.nativeElement;
        const replacement = root.querySelector('fieldset > input');
        if (!(replacement instanceof HTMLInputElement)) throw new Error('Missing second file input.');
        const file = new File(['a'], 'a.png');
        Object.defineProperty(field, 'files', { value: [file] });
        host.useReplacement.set(true);
        await fixture.whenStable();
        field.dispatchEvent(new Event('change'));
        Object.defineProperty(replacement, 'files', { value: [file] });
        replacement.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(host.selections).toEqual([[file]]);
        fixture.destroy();
        replacement.dispatchEvent(new Event('change'));
        expect(host.selections).toEqual([[file]]);
    });

    it('delivers the completed selection when the input changes and resets it before invoking the app handler', async () => {
        const { host, fixture } = await setup();
        const root: HTMLElement = fixture.nativeElement;
        const replacement = root.querySelector<HTMLInputElement>('fieldset > input');
        if (!replacement) throw new Error('Missing second file input.');
        const file = new File(['a'], 'early.png');
        Object.defineProperty(replacement, 'files', { value: [file] });
        const clear = vi.spyOn(replacement, 'value', 'set');
        host.useReplacement.set(true);
        await fixture.whenStable();
        expect(host.selections).toEqual([[file]]);
        expect(clear.mock.calls).toEqual([['']]);
    });

    it('clears a previous selection when binding a disabled zone without notifying the app', async () => {
        const { host, fixture } = await setup();
        const root: HTMLElement = fixture.nativeElement;
        const replacement = root.querySelector<HTMLInputElement>('fieldset > input');
        if (!replacement) throw new Error('Missing second file input.');
        Object.defineProperty(replacement, 'files', { value: [new File(['a'], 'disabled.png')] });
        const clear = vi.spyOn(replacement, 'value', 'set');
        host.disabled.set(true);
        host.useReplacement.set(true);
        await fixture.whenStable();
        expect(clear.mock.calls).toEqual([['']]);
        host.disabled.set(false);
        await fixture.whenStable();
        expect(host.selections).toEqual([]);
    });

    it('renders accessible markup during SSR without opening a browser dialog', async () => {
        TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
        const { field, zone, fixture } = await setup();
        const click = vi.spyOn(field, 'click');
        zone.click();
        await fixture.whenStable();
        expect(zone.getAttribute('role')).toBe('button');
        expect(click).not.toHaveBeenCalled();
    });
});
