import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { UiButtonComponent, buttonVariants } from '@ui/components/button';

/**
 * Exercise buttons through DOM events and consumer handlers.
 */
@Component({
    imports: [UiButtonComponent],
    template: `
        <button
            uiButton
            id="native"
            [disabled]="blocked()"
            [focusableWhenDisabled]="focusable()"
            [tabIndex]="tabIndex()"
            (click)="activate()"
        >
            Действие
        </button>
        <a
            uiButton
            id="link"
            href="#target"
            [disabled]="blocked()"
            [focusableWhenDisabled]="focusable()"
            (click)="activate()"
        >
            Ссылка
        </a>
        <span
            uiButton
            id="custom"
            [disabled]="blocked()"
            [focusableWhenDisabled]="focusable()"
            (click)="activate()"
        >
            Другой тег
        </span>
        <div uiButton id="complex" (click)="activate()"><input id="child" /></div>
        <button uiButton id="submit" type="submit">Отправить</button>
        <button uiButton id="reset" type="reset">Сбросить</button>
        <button uiButton id="excluded" tabindex="-1">Вне порядка Tab</button>
        <span uiButton id="cancel-keydown" (keydown)="$event.preventDefault()" (click)="activate()">
            Отмена нажатия
        </span>
        <span uiButton id="cancel-keyup" (keyup)="$event.preventDefault()" (click)="activate()">
            Отмена отпускания
        </span>
    `,
})
class ButtonHost {
    readonly blocked = signal(false);
    readonly focusable = signal(false);
    readonly tabIndex = signal<number | null>(null);
    readonly count = signal(0);

    /**
     * The counter records calls to the consumer’s own handler.
     */
    activate(): void {
        this.count.update((value) => value + 1);
    }
}

/**
 * Return the expected element or fail with a clear error.
 */
function element(fixture: ComponentFixture<ButtonHost>, id: string): HTMLElement {
    const result = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('#' + id);
    if (!result) {
        throw new Error('Missing element with ID ' + id);
    }
    return result;
}

/**
 * Create a cancelable keyboard event that bubbles normally.
 */
function keyboard(
    target: HTMLElement,
    type: 'keydown' | 'keyup',
    key: string,
    repeat = false,
): KeyboardEvent {
    const event = new KeyboardEvent(type, { key, repeat, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
}

describe('Button semantics and accessibility', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('preserves link semantics and requires an explicit type for form submission', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        expect(element(fixture, 'native').getAttribute('type')).toBe('button');
        expect(element(fixture, 'submit').getAttribute('type')).toBe('submit');
        expect(element(fixture, 'reset').getAttribute('type')).toBe('reset');
        expect(element(fixture, 'link').hasAttribute('role')).toBe(false);
        expect(element(fixture, 'link').getAttribute('href')).toBe('#target');
        expect(element(fixture, 'custom').getAttribute('role')).toBe('button');
        expect(element(fixture, 'custom').tabIndex).toBe(0);
    });

    it.each(['native', 'link', 'custom'])(
        'blocks the consumer handler on a disabled %s',
        async (id) => {
            const fixture = TestBed.createComponent(ButtonHost);
            fixture.componentInstance.blocked.set(true);
            await fixture.whenStable();
            const control = element(fixture, id);
            const click = new MouseEvent('click', { bubbles: true, cancelable: true });
            control.dispatchEvent(click);
            await fixture.whenStable();
            expect(click.defaultPrevented).toBe(true);
            expect(fixture.componentInstance.count()).toBe(0);
            expect(control.tabIndex).toBe(-1);
            expect(control.hasAttribute('data-disabled')).toBe(true);
        },
    );

    it('blocks middle-click navigation on disabled links', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        fixture.componentInstance.blocked.set(true);
        await fixture.whenStable();
        const event = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
        element(fixture, 'link').dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
    });

    it('retains focus on a disabled button while blocking activation', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        fixture.componentInstance.focusable.set(true);
        await fixture.whenStable();
        const button = element(fixture, 'native');
        button.focus();
        fixture.componentInstance.blocked.set(true);
        await fixture.whenStable();
        expect(document.activeElement).toBe(button);
        expect(button.hasAttribute('disabled')).toBe(false);
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(button.tabIndex).toBe(0);
        button.click();
        expect(fixture.componentInstance.count()).toBe(0);
        fixture.componentInstance.blocked.set(false);
        await fixture.whenStable();
        button.click();
        expect(fixture.componentInstance.count()).toBe(1);
    });

    it('restores the custom tabIndex when re-enabled', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        fixture.componentInstance.tabIndex.set(3);
        await fixture.whenStable();
        expect(element(fixture, 'native').tabIndex).toBe(3);
        fixture.componentInstance.blocked.set(true);
        await fixture.whenStable();
        expect(element(fixture, 'native').tabIndex).toBe(-1);
        fixture.componentInstance.blocked.set(false);
        await fixture.whenStable();
        expect(element(fixture, 'native').tabIndex).toBe(3);
    });

    it('preserves an explicit native tabindex attribute', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        expect(element(fixture, 'excluded').tabIndex).toBe(-1);
    });

    it('repeats Enter activation on a custom element while the key is held', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        const button = element(fixture, 'custom');
        keyboard(button, 'keydown', 'Enter');
        keyboard(button, 'keydown', 'Enter', true);
        expect(fixture.componentInstance.count()).toBe(2);
    });

    it('activates on Space release unless focus was lost', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        const button = element(fixture, 'custom');
        expect(keyboard(button, 'keydown', ' ').defaultPrevented).toBe(true);
        expect(fixture.componentInstance.count()).toBe(0);
        keyboard(button, 'keyup', ' ');
        expect(fixture.componentInstance.count()).toBe(1);
        keyboard(button, 'keydown', ' ');
        button.dispatchEvent(new FocusEvent('blur'));
        keyboard(button, 'keyup', ' ');
        expect(fixture.componentInstance.count()).toBe(1);
    });

    it('ignores Space release if disabled while the key was held', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        const button = element(fixture, 'custom');
        keyboard(button, 'keydown', ' ');
        fixture.componentInstance.blocked.set(true);
        await fixture.whenStable();
        keyboard(button, 'keyup', ' ');
        expect(fixture.componentInstance.count()).toBe(0);
    });

    it('keeps a canceled press canceled after re-enabling', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        const button = element(fixture, 'custom');
        keyboard(button, 'keydown', ' ');
        await fixture.whenStable();
        fixture.componentInstance.blocked.set(true);
        await fixture.whenStable();
        fixture.componentInstance.blocked.set(false);
        await fixture.whenStable();
        keyboard(button, 'keyup', ' ');
        await fixture.whenStable();
        expect(fixture.componentInstance.count()).toBe(0);
        expect(button.hasAttribute('data-active')).toBe(false);
    });

    it('leaves key handling to links and nested inputs', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        expect(keyboard(element(fixture, 'link'), 'keydown', ' ').defaultPrevented).toBe(false);
        expect(keyboard(element(fixture, 'child'), 'keydown', 'Enter').defaultPrevented).toBe(false);
        expect(fixture.componentInstance.count()).toBe(0);
    });

    it('lets consumers cancel Enter and Space on keydown', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        const button = element(fixture, 'cancel-keydown');
        keyboard(button, 'keydown', 'Enter');
        keyboard(button, 'keydown', ' ');
        keyboard(button, 'keyup', ' ');
        await fixture.whenStable();
        expect(fixture.componentInstance.count()).toBe(0);
    });

    it('lets consumers cancel Space on keyup', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        const button = element(fixture, 'cancel-keyup');
        keyboard(button, 'keydown', ' ');
        keyboard(button, 'keyup', ' ');
        await fixture.whenStable();
        expect(fixture.componentInstance.count()).toBe(0);
    });

    it('forwards keyboard modifiers to the activation event', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        const button = element(fixture, 'custom');
        const onClick = vi.fn<(event: MouseEvent) => void>();
        button.addEventListener('click', onClick);
        try {
            button.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'Enter',
                    bubbles: true,
                    cancelable: true,
                    ctrlKey: true,
                    altKey: true,
                    shiftKey: true,
                    metaKey: true,
                }),
            );
            await fixture.whenStable();
            expect(onClick).toHaveBeenCalledOnce();
            expect(onClick.mock.calls[0]?.[0]).toMatchObject({
                ctrlKey: true,
                altKey: true,
                shiftKey: true,
                metaKey: true,
                detail: 0,
            });
        } finally {
            button.removeEventListener('click', onClick);
        }
    });

    it('removes event interception on destruction', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        fixture.componentInstance.blocked.set(true);
        await fixture.whenStable();
        const button = element(fixture, 'custom');
        fixture.destroy();
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        button.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
    });
});

describe('Custom button link styling', () => {
    it('preserves explicit height, corner radius, and SVG size over size presets', () => {
        const classes = buttonVariants({
            size: 'xs',
            className: 'h-12 rounded-full [&_svg:not([class*=size-])]:size-6!',
        }).split(' ');
        expect(classes).toContain('h-12');
        expect(classes).not.toContain('h-6');
        expect(classes).toContain('rounded-full');
        expect(classes).toContain('[&_svg:not([class*=size-])]:size-6!');
        expect(classes).not.toContain('[&_svg:not([class*=size-])]:size-3!');
    });
    it('ignores custom button activation during IME composition', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        await fixture.whenStable();
        const target = element(fixture, 'custom');
        target.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
        );
        target.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', isComposing: true, bubbles: true }));
        target.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', isComposing: true, bubbles: true }));
        expect(fixture.componentInstance.count()).toBe(0);
    });

    it('omits non-finite numeric tabindex values', async () => {
        const fixture = TestBed.createComponent(ButtonHost);
        fixture.componentInstance.tabIndex.set(Infinity);
        await fixture.whenStable();
        expect(element(fixture, 'native').getAttribute('tabindex')).toBe('0');
    });
});
