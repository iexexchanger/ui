import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { UiResizableComponent, type UiResizableOrientation } from '@ui/components/resizable';

/**
 * Use an external size model to check feedback and gesture rollback. Keep both panels accessible
 * when orientation changes.
 */
@Component({
    imports: [UiResizableComponent],
    template: `
        <ui-resizable
            label="Навигация"
            [(size)]="size"
            [minSize]="20"
            [maxSize]="70"
            [orientation]="orientation()"
            [disabled]="disabled()"
            [style.direction]="direction()"
            (resizeEnd)="last.set($event)"
        >
            <nav uiResizablePrimary>Разделы</nav>
            <article uiResizableSecondary>Подробности</article>
        </ui-resizable>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class ResizableHost {
    readonly size = signal(45);
    readonly last = signal<number | null>(null);
    readonly orientation = signal<UiResizableOrientation>('horizontal');
    readonly direction = signal('ltr');
    readonly disabled = signal(false);
}

/**
 * Create an independent pair of panels and find the separator by its public role.
 */
async function setupPanels() {
    const fixture = TestBed.createComponent(ResizableHost);
    await fixture.whenStable();
    const node: HTMLElement = fixture.nativeElement;
    const root = node.querySelector<HTMLElement>('ui-resizable');
    const handle = node.querySelector<HTMLElement>('[role="separator"]');
    if (!root || !handle) {
        throw new Error('Missing accessible separator in the panel.');
    }
    return { fixture, root, handle, host: fixture.componentInstance };
}

/**
 * Dispatch a key and report whether the separator handled it.
 */
function key(handle: HTMLElement, value: string): boolean {
    return !handle.dispatchEvent(
        new KeyboardEvent('keydown', {
            key: value,
            bubbles: true,
            cancelable: true,
        }),
    );
}

/**
 * Assign an explicit gesture ID to test simultaneous pointers.
 */
function drag(handle: HTMLElement, type: string, x: number, pointerId = 1): void {
    const event = new MouseEvent(type, { clientX: x, clientY: 20, cancelable: true });
    Object.defineProperties(event, { pointerId: { value: pointerId }, isPrimary: { value: true } });
    handle.dispatchEvent(event);
}

it('links the separator to the first panel and clamps the displayed external size', async () => {
    const { fixture, root, handle, host } = await setupPanels();
    expect(handle.getAttribute('aria-label')).toBe('Навигация');
    expect(handle.getAttribute('aria-orientation')).toBe('vertical');
    expect(handle.getAttribute('aria-valuenow')).toBe('45');
    expect(handle.getAttribute('aria-valuemin')).toBe('20');
    expect(handle.getAttribute('aria-valuemax')).toBe('70');
    expect(handle.tabIndex).toBe(0);
    expect(root.querySelector('#' + handle.getAttribute('aria-controls'))?.textContent).toContain(
        'Разделы',
    );
    expect(root.querySelector('article')?.textContent).toContain('Подробности');
    host.size.set(95);
    await fixture.whenStable();
    expect(handle.getAttribute('aria-valuenow')).toBe('70');
    expect(host.size()).toBe(95);
    expect(host.last()).toBeNull();
});

it('resizes along the active axis, respects RTL, and leaves other keys free', async () => {
    const { fixture, handle, host } = await setupPanels();
    expect(key(handle, 'ArrowDown')).toBe(false);
    expect(key(handle, 'ArrowRight')).toBe(true);
    await fixture.whenStable();
    expect(host.size()).toBe(50);
    expect(host.last()).toBe(50);
    host.direction.set('rtl');
    await fixture.whenStable();
    key(handle, 'ArrowLeft');
    await fixture.whenStable();
    expect(host.size()).toBe(55);
    host.orientation.set('vertical');
    await fixture.whenStable();
    expect(handle.getAttribute('aria-orientation')).toBe('horizontal');
    expect(key(handle, 'ArrowRight')).toBe(false);
    key(handle, 'ArrowUp');
    await fixture.whenStable();
    expect(host.size()).toBe(50);
    key(handle, 'End');
    key(handle, 'ArrowDown');
    await fixture.whenStable();
    expect(host.size()).toBe(70);
    key(handle, 'Home');
    await fixture.whenStable();
    expect(host.size()).toBe(20);
    host.disabled.set(true);
    await fixture.whenStable();
    expect(handle.tabIndex).toBe(-1);
    expect(handle.getAttribute('aria-disabled')).toBe('true');
    expect(key(handle, 'End')).toBe(false);
    await fixture.whenStable();
    expect(host.size()).toBe(20);
});

it('keeps size unchanged during IME composition or after an external handler cancels the key', async () => {
    const { fixture, handle, host } = await setupPanels();
    const processed = new KeyboardEvent('keydown', { key: 'Home', cancelable: true });
    processed.preventDefault();
    handle.dispatchEvent(processed);
    const composing = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        cancelable: true,
        isComposing: true,
    });
    handle.dispatchEvent(composing);
    await fixture.whenStable();
    expect(composing.defaultPrevented).toBe(false);
    expect(host.size()).toBe(45);
    expect(host.last()).toBeNull();
});

it('excludes handle width from calculations and restores size without committing on cancellation', async () => {
    const { fixture, root, handle, host } = await setupPanels();
    const measure = vi
        .spyOn(root, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(0, 0, 424, 120));
    vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(new DOMRect(180, 0, 24, 120));
    drag(handle, 'pointerdown', 180);
    drag(handle, 'pointermove', 240, 2);
    await fixture.whenStable();
    expect(host.size()).toBe(45);
    drag(handle, 'pointermove', 220);
    await fixture.whenStable();
    expect(host.size()).toBe(55);
    expect(host.last()).toBeNull();
    expect(key(handle, 'Escape')).toBe(true);
    await fixture.whenStable();
    expect(host.size()).toBe(45);
    expect(host.last()).toBeNull();
    drag(handle, 'pointerdown', 180);
    drag(handle, 'pointermove', 190);
    drag(handle, 'pointermove', 300);
    drag(handle, 'pointerup', 300);
    await fixture.whenStable();
    expect(host.size()).toBe(70);
    expect(host.last()).toBe(70);
    expect(measure).toHaveBeenCalledTimes(2);
});

it('uses final pointer coordinates and the actual track length inside the border', async () => {
    const { fixture, root, handle, host } = await setupPanels();
    // The tracks span 200 px and the separator spans 24 px. With a 2 px border on each side and a
    // 2× visual scale, moving 40 px changes the split by 10 percentage points.
    Object.defineProperties(root, { offsetWidth: { value: 228 }, clientWidth: { value: 224 } });
    const measure = vi
        .spyOn(root, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(0, 0, 456, 240));
    vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(new DOMRect(184, 0, 48, 240));
    drag(handle, 'pointerdown', 184);
    drag(handle, 'pointermove', 204);
    await fixture.whenStable();
    expect(host.size()).toBe(50);
    drag(handle, 'pointerup', 260, 2);
    drag(handle, 'pointerup', 224);
    await fixture.whenStable();
    expect(host.size()).toBe(55);
    expect(host.last()).toBe(55);
    expect(measure).toHaveBeenCalledOnce();
});

it('handles pointer release without an intermediate move event', async () => {
    const { fixture, root, handle, host } = await setupPanels();
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 424, 120));
    vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(new DOMRect(180, 0, 24, 120));
    drag(handle, 'pointerdown', 180);
    drag(handle, 'pointerup', 220);
    await fixture.whenStable();
    expect(host.last()).toBe(55);
    expect(host.size()).toBe(55);
});

it('preserves out-of-range external sizes on click and cancellation', async () => {
    const { fixture, root, handle, host } = await setupPanels();
    host.size.set(95);
    await fixture.whenStable();
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 424, 120));
    vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(new DOMRect(280, 0, 24, 120));
    drag(handle, 'pointerdown', 280);
    drag(handle, 'pointerup', 280);
    await fixture.whenStable();
    expect(host.size()).toBe(95);
    drag(handle, 'pointerdown', 280);
    drag(handle, 'pointermove', 240);
    await fixture.whenStable();
    expect(host.size()).toBe(60);
    drag(handle, 'pointercancel', 240);
    await fixture.whenStable();
    expect(host.size()).toBe(95);
    expect(handle.getAttribute('aria-valuenow')).toBe('70');
    expect(host.last()).toBeNull();
});

it('ignores a late gesture cancellation after the parent supplies a new value', async () => {
    const { fixture, root, handle, host } = await setupPanels();
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 424, 120));
    vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(new DOMRect(180, 0, 24, 120));
    drag(handle, 'pointerdown', 180);
    drag(handle, 'pointermove', 220);
    await fixture.whenStable();
    expect(host.size()).toBe(55);
    host.size.set(64);
    await fixture.whenStable();
    drag(handle, 'pointermove', 200);
    drag(handle, 'pointercancel', 200);
    await fixture.whenStable();
    expect(host.size()).toBe(64);
    expect(host.last()).toBeNull();
});

it('distinguishes constraint updates during a gesture from user edits', async () => {
    const fixture = TestBed.createComponent(UiResizableComponent);
    const resized = vi.fn<(size: number) => void>();
    const subscription = fixture.componentInstance.resizeEnd.subscribe(resized);
    try {
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const handle = root.querySelector<HTMLElement>('[role="separator"]');
        if (!handle) throw new Error('Missing separator.');
        vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 424, 120));
        vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(new DOMRect(200, 0, 24, 120));
        drag(handle, 'pointerdown', 200);
        fixture.componentRef.setInput('minSize', 60);
        await fixture.whenStable();
        drag(handle, 'pointerup', 200);
        await fixture.whenStable();
        expect(handle.getAttribute('aria-valuenow')).toBe('60');
        expect(fixture.componentInstance.size()).toBe(50);
        expect(resized).not.toHaveBeenCalled();
    } finally {
        subscription.unsubscribe();
    }
});
