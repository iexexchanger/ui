import {Component, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {UiButtonComponent} from '@ui/components/button';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';

@Component({
    imports: [UiDialogComponent, UiDialogTriggerDirective, UiDialogCloseDirective, UiButtonComponent],
    template: `<ui-dialog [(open)]="open" [disabled]="rootDisabled()" [id]="rootId()">
        <button uiDialogTrigger data-native-trigger [id]="triggerId()" [disabled]="localDisabled()"
            [attr.type]="buttonType()" (click)="triggerClick($event)">Open</button>
        <button uiDialogTrigger data-static-disabled disabled (click)="triggerClick($event)">Disabled</button>
        <button uiButton uiDialogTrigger data-focusable-trigger [disabled]="localDisabled()"
            focusableWhenDisabled (click)="triggerClick($event)">Focusable</button>
        <div uiDialogTrigger data-custom-trigger (click)="triggerClick($event)"
            (keydown)="cancelKey($event)"><input data-nested-input /></div>
        <div uiButton uiDialogTrigger data-button-trigger (click)="triggerClick($event)">Button</div>
        <button uiDialogClose data-native-close [disabled]="closeDisabled()"
            (click)="closeClick($event)">Close</button>
        <div uiDialogClose data-custom-close (click)="closeClick($event)"
            (keydown)="cancelKey($event)">Close</div>
        <div uiButton uiDialogClose data-button-close (click)="closeClick($event)">Close</div>
    </ui-dialog>`,
})
class DialogActivationHost {
    readonly open = signal(false);
    readonly rootDisabled = signal(false);
    readonly localDisabled = signal(false);
    readonly closeDisabled = signal(false);
    readonly cancelClick = signal(false);
    readonly cancelKeyboard = signal(false);
    readonly rootId = signal('dialog-a');
    readonly triggerId = signal<string | null>(null);
    readonly buttonType = signal<string | null>(null);
    triggerClicks = 0;
    closeClicks = 0;

    triggerClick(event: MouseEvent): void {
        this.triggerClicks++;
        if (this.cancelClick()) {
            event.preventDefault();
        }
    }

    closeClick(event: MouseEvent): void {
        this.closeClicks++;
        if (this.cancelClick()) {
            event.preventDefault();
        }
    }

    cancelKey(event: KeyboardEvent): void {
        if (this.cancelKeyboard()) {
            event.preventDefault();
        }
    }
}

@Component({
    imports: [UiDialogComponent, UiDialogContentComponent, UiDialogTitleComponent, UiDialogDescriptionComponent],
    template: `<ui-dialog [id]="rootId()" defaultOpen>
        <ui-dialog-content>
            @if (showTitle()) {
                <ui-dialog-title [id]="titleId()">Title</ui-dialog-title>
            }
            @if (showDescription()) {
                <ui-dialog-description [id]="descriptionId()">Description</ui-dialog-description>
            }
        </ui-dialog-content>
    </ui-dialog>`,
})
class DialogIdsHost {
    readonly rootId = signal('dialog-a');
    readonly titleId = signal<string | null>(null);
    readonly descriptionId = signal<string | null>(null);
    readonly showTitle = signal(true);
    readonly showDescription = signal(true);
}

function key(element: HTMLElement, type: 'keydown' | 'keyup', value: string,
    options: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent(type, {key: value, bubbles: true, cancelable: true, ...options});
    element.dispatchEvent(event);
    return event;
}

describe('Dialog native activation and disabled states', () => {
    it('leaves Enter and Space to native buttons and runs the action through the consumer click handler', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-native-trigger]') as HTMLButtonElement;
        const close = fixture.nativeElement.querySelector('[data-native-close]') as HTMLButtonElement;

        expect(key(trigger, 'keydown', 'Enter').defaultPrevented).toBe(false);
        expect(fixture.componentInstance.open()).toBe(false);
        // jsdom does not synthesize a default click for a key press. First check that the key
        // passes through, then dispatch the native click separately.
        trigger.click();
        expect(fixture.componentInstance.triggerClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(true);
        expect(key(close, 'keydown', ' ').defaultPrevented).toBe(false);
        close.click();
        expect(fixture.componentInstance.closeClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('respects consumer preventDefault calls on open and close', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        fixture.componentInstance.cancelClick.set(true);
        await fixture.whenStable();
        (fixture.nativeElement.querySelector('[data-native-trigger]') as HTMLButtonElement).click();
        expect(fixture.componentInstance.triggerClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(false);

        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        (fixture.nativeElement.querySelector('[data-native-close]') as HTMLButtonElement).click();
        expect(fixture.componentInstance.closeClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('preserves static disabled attributes and combines local and root disabled states', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-native-trigger]') as HTMLButtonElement;
        const disabled = fixture.nativeElement.querySelector('[data-static-disabled]') as HTMLButtonElement;
        expect(disabled.disabled).toBe(true);
        disabled.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
        expect(fixture.componentInstance.triggerClicks).toBe(0);

        fixture.componentInstance.localDisabled.set(true);
        await fixture.whenStable();
        expect(trigger.disabled).toBe(true);
        fixture.componentInstance.localDisabled.set(false);
        fixture.componentInstance.rootDisabled.set(true);
        await fixture.whenStable();
        expect(trigger.disabled).toBe(true);
        key(trigger, 'keydown', 'ArrowDown');
        trigger.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
        expect(fixture.componentInstance.open()).toBe(false);
        expect(fixture.componentInstance.triggerClicks).toBe(0);

        fixture.componentInstance.rootDisabled.set(false);
        await fixture.whenStable();
        expect(trigger.disabled).toBe(false);
        trigger.click();
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('keeps UiButton focusable while blocking both click handlers', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        fixture.componentInstance.localDisabled.set(true);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-focusable-trigger]') as HTMLButtonElement;
        expect(trigger.disabled).toBe(false);
        expect(trigger.getAttribute('aria-disabled')).toBe('true');
        trigger.click();
        expect(fixture.componentInstance.triggerClicks).toBe(0);
        expect(fixture.componentInstance.open()).toBe(false);

        fixture.componentInstance.localDisabled.set(false);
        fixture.componentInstance.rootDisabled.set(true);
        await fixture.whenStable();
        expect(trigger.disabled).toBe(false);
        trigger.click();
        expect(fixture.componentInstance.triggerClicks).toBe(0);
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('prevents programmatic clicks on a disabled close button from reaching the consumer', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        fixture.componentInstance.open.set(true);
        fixture.componentInstance.closeDisabled.set(true);
        await fixture.whenStable();
        const close = fixture.nativeElement.querySelector('[data-native-close]') as HTMLButtonElement;
        close.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
        expect(fixture.componentInstance.closeClicks).toBe(0);
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('avoids submitting forms by default and preserves an explicit dynamic type', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-native-trigger]') as HTMLButtonElement;
        const close = fixture.nativeElement.querySelector('[data-native-close]') as HTMLButtonElement;
        expect(trigger.type).toBe('button');
        expect(close.type).toBe('button');
        fixture.componentInstance.buttonType.set('submit');
        await fixture.whenStable();
        expect(trigger.type).toBe('submit');
        fixture.componentInstance.buttonType.set('reset');
        await fixture.whenStable();
        expect(trigger.type).toBe('reset');
    });
});

describe('Dialog keyboard behavior on custom elements', () => {
    it('activates once on Enter and ignores key repeats', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-custom-trigger]') as HTMLElement;
        expect(trigger.getAttribute('role')).toBe('button');
        expect(trigger.tabIndex).toBe(0);
        key(trigger, 'keydown', 'Enter');
        key(trigger, 'keydown', 'Enter', {repeat: true});
        expect(fixture.componentInstance.triggerClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('clicks on Space release and cancels the press on blur', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-custom-trigger]') as HTMLElement;
        key(trigger, 'keydown', ' ');
        expect(fixture.componentInstance.triggerClicks).toBe(0);
        key(trigger, 'keyup', ' ');
        expect(fixture.componentInstance.triggerClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(true);

        key(trigger, 'keydown', ' ');
        trigger.dispatchEvent(new FocusEvent('blur'));
        key(trigger, 'keyup', ' ');
        expect(fixture.componentInstance.triggerClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('respects IME input and canceled keys on custom Trigger and Close elements', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-custom-trigger]') as HTMLElement;
        key(trigger, 'keydown', 'Enter', {isComposing: true});
        key(trigger, 'keydown', ' ', {isComposing: true});
        key(trigger, 'keyup', ' ', {isComposing: true});
        expect(fixture.componentInstance.triggerClicks).toBe(0);
        expect(fixture.componentInstance.open()).toBe(false);

        fixture.componentInstance.cancelKeyboard.set(true);
        key(trigger, 'keydown', 'Enter');
        expect(fixture.componentInstance.triggerClicks).toBe(0);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        const close = fixture.nativeElement.querySelector('[data-custom-close]') as HTMLElement;
        key(close, 'keydown', 'Enter');
        expect(fixture.componentInstance.closeClicks).toBe(0);
        fixture.componentInstance.cancelKeyboard.set(false);
        key(close, 'keydown', 'Enter', {isComposing: true});
        expect(fixture.componentInstance.closeClicks).toBe(0);
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('leaves nested field keys alone and opens on ArrowDown from the trigger itself', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('[data-nested-input]') as HTMLInputElement;
        expect(key(input, 'keydown', 'Enter').defaultPrevented).toBe(false);
        expect(key(input, 'keydown', 'ArrowDown').defaultPrevented).toBe(false);
        expect(fixture.componentInstance.open()).toBe(false);
        const trigger = fixture.nativeElement.querySelector('[data-custom-trigger]') as HTMLElement;
        key(trigger, 'keydown', 'ArrowDown');
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('avoids duplicate UiButton keyboard clicks on open and close', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-button-trigger]') as HTMLElement;
        key(trigger, 'keydown', 'Enter');
        expect(fixture.componentInstance.triggerClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(true);
        const close = fixture.nativeElement.querySelector('[data-button-close]') as HTMLElement;
        key(close, 'keydown', ' ');
        expect(fixture.componentInstance.closeClicks).toBe(0);
        key(close, 'keyup', ' ');
        expect(fixture.componentInstance.closeClicks).toBe(1);
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('removes activation listeners when the owner is destroyed', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-custom-trigger]') as HTMLElement;
        const dialog = fixture.debugElement.query(By.directive(UiDialogComponent)).injector.get(UiDialogComponent);
        const toggle = vi.spyOn(dialog, 'toggleDialog');
        fixture.destroy();
        trigger.click();
        key(trigger, 'keydown', 'Enter');
        expect(toggle).not.toHaveBeenCalled();
    });
});

describe('Dialog ARIA ID updates', () => {
    it('retains a distinct trigger ID across root ID changes and accepts an external ID', async () => {
        const fixture = TestBed.createComponent(DialogActivationHost);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('[data-native-trigger]') as HTMLElement;
        const custom = fixture.nativeElement.querySelector('[data-custom-trigger]') as HTMLElement;
        const initialId = trigger.id;
        expect(initialId).not.toBe(custom.id);
        fixture.componentInstance.rootId.set('dialog-b');
        await fixture.whenStable();
        expect(trigger.id).toBe(initialId);
        expect(trigger.getAttribute('aria-controls')).toBe('dialog-b-content');
        fixture.componentInstance.triggerId.set('customer-trigger');
        await fixture.whenStable();
        expect(trigger.id).toBe('customer-trigger');
    });

    it('updates fallback title and description IDs when the root ID changes', async () => {
        const fixture = TestBed.createComponent(DialogIdsHost);
        await fixture.whenStable();
        const panel = document.querySelector('[role="dialog"]') as HTMLElement;
        expect(panel.getAttribute('aria-labelledby')).toBe('dialog-a-title');
        expect(panel.getAttribute('aria-describedby')).toBe('dialog-a-description');
        fixture.componentInstance.rootId.set('dialog-b');
        await fixture.whenStable();
        expect(panel.id).toBe('dialog-b-content');
        expect(panel.getAttribute('aria-labelledby')).toBe('dialog-b-title');
        expect(panel.getAttribute('aria-describedby')).toBe('dialog-b-description');
        expect(panel.querySelector('ui-dialog-title')?.id).toBe('dialog-b-title');
        expect(panel.querySelector('ui-dialog-description')?.id).toBe('dialog-b-description');
    });

    it('updates external IDs and clears references when the associated parts disappear', async () => {
        const fixture = TestBed.createComponent(DialogIdsHost);
        fixture.componentInstance.titleId.set('title-a');
        fixture.componentInstance.descriptionId.set('description-a');
        await fixture.whenStable();
        const panel = document.querySelector('[role="dialog"]') as HTMLElement;
        fixture.componentInstance.titleId.set('title-b');
        fixture.componentInstance.descriptionId.set('description-b');
        await fixture.whenStable();
        expect(panel.getAttribute('aria-labelledby')).toBe('title-b');
        expect(panel.getAttribute('aria-describedby')).toBe('description-b');
        fixture.componentInstance.showTitle.set(false);
        fixture.componentInstance.showDescription.set(false);
        await fixture.whenStable();
        expect(panel.getAttribute('aria-labelledby')).toBeNull();
        expect(panel.getAttribute('aria-describedby')).toBeNull();
    });
});
