import { vi } from 'vitest';
import type { ComponentFixture } from '@angular/core/testing';

/**
 * Waits for two virtual list scheduling phases. The first frame delivers the CDK scroll
 * notification and renders the new window. The second verifies stable DOM geometry before focus
 * settles. Angular processes only scheduled zoneless renders after each frame.
 *
 * @typeParam T The component that owns the view under test.
 * @param fixture The view after a data change or user action.
 */
export async function settleVirtualScrollLayout<T>(fixture: ComponentFixture<T>): Promise<void> {
    await fixture.whenStable();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await fixture.whenStable();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await fixture.whenStable();
}

/**
 * Supplies the layout height missing in jsdom from the actual CDK spacer. Angular still updates
 * the spacer, preserving the delay between an itemSize change and DOM readiness. Other elements
 * are untouched. The test restores the stub with vi.restoreAllMocks().
 */
export function mockVirtualScrollHeight(): void {
    const nativeHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')?.get;
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (
        this: Element,
    ): number {
        if (this.tagName !== 'CDK-VIRTUAL-SCROLL-VIEWPORT') return nativeHeight?.call(this) ?? 0;
        const spacer = this.querySelector<HTMLElement>('.cdk-virtual-scroll-spacer');
        return Math.max(this.clientHeight, Number.parseFloat(spacer?.style.height || '0'));
    });
}

/**
 * Supplies jsdom coordinates only for the CDK viewport and virtual rows. Positions come from the
 * rendered wrapper transform and inline row heights. A stale transform remains observable because
 * the stub neither looks up logical indexes nor mounts missing rows. Other nodes keep the native
 * getBoundingClientRect. The test calls vi.restoreAllMocks() on cleanup.
 */
export function mockVirtualScrollRects(): void {
    const nativeRect = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ): DOMRect {
        if (this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT') {
            return new DOMRect(0, 0, this.clientWidth || 320, this.clientHeight);
        }
        const row = this.closest<HTMLElement>('.ui-select-virtual-row');
        const viewport = row?.closest<HTMLElement>('cdk-virtual-scroll-viewport');
        const wrapper = row?.parentElement;
        if (
            !row ||
            !viewport ||
            !wrapper ||
            !(this === row || this.matches('[role="option"], ui-select-item'))
        ) {
            return nativeRect.call(this);
        }
        const rows = [...wrapper.children].filter((child) =>
            child.matches('.ui-select-virtual-row'),
        );
        const index = rows.indexOf(row);
        const pitch = Number.parseFloat(row.style.height);
        const offset = Number.parseFloat(
            wrapper.style.transform.match(/translateY\(([-\d.e+]+)px\)/)?.[1] ?? '0',
        );
        if (index < 0 || !Number.isFinite(pitch) || !Number.isFinite(offset)) {
            return nativeRect.call(this);
        }
        const listRect = viewport.getBoundingClientRect();
        return new DOMRect(
            listRect.left,
            listRect.top + offset + index * pitch - viewport.scrollTop,
            viewport.clientWidth || 320,
            pitch,
        );
    });
}
