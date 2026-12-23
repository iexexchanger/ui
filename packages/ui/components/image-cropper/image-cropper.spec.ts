import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { UiImageCropperComponent } from '@ui/components/image-cropper';

/**
 * Mock only image decoding. Exercise actual signal inputs, keyboard events, dragging, and frame
 * rendering.
 */
async function setupCropper() {
    const fixture = TestBed.createComponent(UiImageCropperComponent);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('src', '/landscape.png');
    fixture.componentRef.setInput('alt', 'Озеро');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const photo = root.querySelector('img');
    const viewport = root.querySelector<HTMLElement>('[data-slot="image-cropper-viewport"]');
    if (!photo || !viewport) {
        throw new Error('Missing image viewport.');
    }
    Object.defineProperties(photo, {
        naturalWidth: { value: 800 },
        naturalHeight: { value: 400 },
    });
    return { fixture, root, photo, component, viewport };
}

/**
 * Dispatch a pointer event at the frame's vertical midpoint.
 */
function move(viewport: HTMLElement, type: string, x: number, pointerId = 1): void {
    const event = new MouseEvent(type, { clientX: x, clientY: 100, cancelable: true });
    Object.defineProperties(event, { pointerId: { value: pointerId }, isPrimary: { value: true } });
    viewport.dispatchEvent(event);
}

it('computes the visible source rectangle and clamps the external model without overwriting it', async () => {
    const { fixture, photo, component, viewport } = await setupCropper();
    expect(component.getCrop()).toBeNull();
    const ready = vi.fn();
    const subscription = component.ready.subscribe(ready);
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    expect(photo.alt).toBe('Озеро');
    expect(viewport.tabIndex).toBe(0);
    expect(component.getCrop()).toEqual({ x: 200, y: 0, width: 400, height: 400 });
    expect(ready).toHaveBeenCalledWith(component.getCrop());
    subscription.unsubscribe();
    expect(photo.style.width).toBe('200%');
    expect(photo.style.left).toBe('-50%');
    fixture.componentRef.setInput('crop', { x: 1.2, y: -5, zoom: 8 });
    fixture.componentRef.setInput('maxZoom', 2);
    await fixture.whenStable();
    expect(component.getCrop()).toEqual({ x: 600, y: 0, width: 200, height: 200 });
    expect(component.crop()).toEqual({ x: 1.2, y: -5, zoom: 8 });
    fixture.componentRef.setInput('ratio', 2);
    await fixture.whenStable();
    expect(component.getCrop()).toEqual({ x: 400, y: 0, width: 400, height: 200 });
});

it('supports the slider, arrows, zoom, and reset and blocks interaction when disabled', async () => {
    const { fixture, root, photo, component, viewport } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    const zoom = root.querySelector<HTMLInputElement>('input[type="range"]');
    if (!zoom) {
        throw new Error('Missing zoom slider.');
    }
    zoom.value = '2';
    zoom.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(component.getCrop()).toEqual({ x: 300, y: 100, width: 200, height: 200 });
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    await fixture.whenStable();
    expect(component.crop().x).toBeGreaterThan(0.5);
    expect(component.crop().zoom).toBeGreaterThan(2);
    root.querySelector('button')?.click();
    await fixture.whenStable();
    expect(component.crop()).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();
    expect(zoom.disabled).toBe(true);
    expect(viewport.tabIndex).toBe(-1);
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(component.crop().x).toBe(0.5);
});

it('emits no spurious changes on a fixed axis or at a zoom limit', async () => {
    const { fixture, photo, component, viewport, root } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    const changed = vi.fn();
    component.crop.subscribe(changed);
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: '-' }));
    root.querySelector('button')?.click();
    await fixture.whenStable();
    expect(changed).not.toHaveBeenCalled();
    expect(component.crop()).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    await fixture.whenStable();
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await fixture.whenStable();
    expect(changed).toHaveBeenCalledTimes(2);
    expect(component.crop().y).toBeCloseTo(0.48);
});

it('leaves keys to the editor and respects previously canceled keystrokes', async () => {
    const { fixture, photo, component, viewport } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    const handled = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true });
    handled.preventDefault();
    viewport.dispatchEvent(handled);
    const composing = new KeyboardEvent('keydown', {
        key: '+',
        cancelable: true,
        isComposing: true,
    });
    viewport.dispatchEvent(composing);
    await fixture.whenStable();
    expect(composing.defaultPrevented).toBe(false);
    expect(component.crop()).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
});

it('keeps the last committed crop available for undo after an interrupted drag', async () => {
    const { fixture, photo, component, viewport } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await fixture.whenStable();
    move(viewport, 'pointerdown', 100);
    move(viewport, 'pointermove', 150);
    await fixture.whenStable();
    expect(component.crop().x).toBeLessThan(0.5);
    move(viewport, 'pointercancel', 150);
    await fixture.whenStable();
    expect(component.crop().x).toBeCloseTo(0.52);
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true }));
    await fixture.whenStable();
    expect(component.crop().x).toBe(0.5);
});

it('moves the photo with the pointer, constrains its edges, and cancels unfinished gestures', async () => {
    const { fixture, photo, component, viewport } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
    move(viewport, 'pointerdown', 100);
    move(viewport, 'pointermove', 10, 2);
    await fixture.whenStable();
    expect(component.crop().x).toBe(0.5);
    move(viewport, 'pointermove', 150);
    await fixture.whenStable();
    expect(component.getCrop()?.x).toBe(100);
    move(viewport, 'pointermove', 350);
    await fixture.whenStable();
    expect(component.getCrop()?.x).toBe(0);
    move(viewport, 'pointercancel', 350);
    await fixture.whenStable();
    expect(component.getCrop()?.x).toBe(200);
});

it('uses the final release position without repeating events at the frame edge', async () => {
    const { fixture, photo, component, viewport } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
    const changed = vi.fn();
    component.crop.subscribe(changed);
    move(viewport, 'pointerdown', 100);
    move(viewport, 'pointerup', 150, 2);
    move(viewport, 'pointerup', 150);
    await fixture.whenStable();
    expect(component.getCrop()?.x).toBe(100);
    expect(changed).toHaveBeenCalledOnce();

    move(viewport, 'pointerdown', 150);
    move(viewport, 'pointermove', 240);
    move(viewport, 'pointermove', 250);
    move(viewport, 'pointerup', 260);
    await fixture.whenStable();
    expect(component.getCrop()?.x).toBe(0);
    expect(changed).toHaveBeenCalledTimes(2);
});

it('calculates movement from the frame\'s inner width and CSS scale', async () => {
    const { fixture, photo, component, viewport } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    // A 1 px border on each side at 2× scale yields 404 screen pixels around 400 pixels of content.
    Object.defineProperties(viewport, { offsetWidth: { value: 202 }, clientWidth: { value: 200 } });
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 404, 404));
    move(viewport, 'pointerdown', 100);
    move(viewport, 'pointermove', 200);
    await fixture.whenStable();
    expect(component.getCrop()?.x).toBeCloseTo(100);
});

it('preserves the new crop when canceling a gesture on the previous file', async () => {
    const { fixture, photo, component, viewport, root } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
    move(viewport, 'pointerdown', 100);
    move(viewport, 'pointermove', 150);
    await fixture.whenStable();
    expect(component.getCrop()?.x).toBe(100);

    const replacement = { x: 0.8, y: 0.2, zoom: 2 };
    const changed = vi.fn();
    component.crop.subscribe(changed);
    fixture.componentRef.setInput('src', '/portrait.png');
    fixture.componentRef.setInput('crop', replacement);
    await fixture.whenStable();
    expect(component.getCrop()).toBeNull();
    expect(component.crop()).toEqual(replacement);
    expect(changed).not.toHaveBeenCalled();
    const portrait = root.querySelector('img');
    if (!portrait) throw new Error('Missing second image.');
    Object.defineProperties(portrait, {
        naturalWidth: { value: 400 },
        naturalHeight: { value: 800 },
    });
    portrait.dispatchEvent(new Event('load'));
    move(viewport, 'pointercancel', 100);
    await fixture.whenStable();
    expect(component.getCrop()).toEqual({ x: 160, y: 120, width: 200, height: 200 });
    expect(changed).not.toHaveBeenCalled();
});

it('ignores stale coordinates after parent changes to geometry or the model', async () => {
    const { fixture, photo, component, viewport } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
    move(viewport, 'pointerdown', 100);
    fixture.componentRef.setInput('ratio', 1.5);
    await fixture.whenStable();
    move(viewport, 'pointermove', 150);
    await fixture.whenStable();
    expect(component.getCrop()?.x).toBe(100);

    move(viewport, 'pointerdown', 100);
    const replacement = { x: 0.4, y: 0.3, zoom: 3 };
    fixture.componentRef.setInput('crop', replacement);
    await fixture.whenStable();
    move(viewport, 'pointermove', 150);
    move(viewport, 'pointercancel', 150);
    await fixture.whenStable();
    expect(component.crop()).toEqual(replacement);
});

it('clears dimensions on source changes and reports load failures', async () => {
    const { fixture, root, photo, component } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    const failed = vi.fn();
    const subscription = component.loadError.subscribe(failed);
    fixture.componentRef.setInput('src', '/missing.png');
    await fixture.whenStable();
    expect(component.getCrop()).toBeNull();
    photo.dispatchEvent(new Event('load'));
    root.querySelector('img')?.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('загрузить');
    expect(failed).toHaveBeenCalledOnce();
    subscription.unsubscribe();
    await expect(component.exportBlob()).rejects.toThrow();
});

it('detects errors before hydration without repeating them on a later browser event', async () => {
    const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    try {
        const fixture = TestBed.createComponent(UiImageCropperComponent);
        const failed = vi.fn();
        fixture.componentInstance.loadError.subscribe(failed);
        fixture.componentRef.setInput('src', '/already-broken.png');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(failed).toHaveBeenCalledOnce();
        expect(root.querySelector('[role="status"]')?.textContent).toContain('загрузить');
        expect(fixture.componentInstance.getCrop()).toBeNull();
        root.querySelector('img')?.dispatchEvent(new Event('error'));
        await fixture.whenStable();
        expect(failed).toHaveBeenCalledOnce();
    } finally {
        complete.mockRestore();
    }
});

it('encodes only the visible area at the specified width and proportional height', async () => {
    const { fixture, photo, component } = await setupCropper();
    fixture.componentRef.setInput('ratio', 2);
    fixture.componentRef.setInput('crop', { x: 0.5, y: 0.5, zoom: 2 });
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    const canvas = photo.ownerDocument.createElement('canvas');
    const drawImage = vi.fn();
    const blob = new Blob(['preview'], { type: 'image/webp' });
    const toBlob = vi.fn((callback: BlobCallback) => callback(blob));
    Object.defineProperties(canvas, {
        getContext: { value: () => ({ drawImage }) },
        toBlob: { value: toBlob },
    });
    const create = vi.spyOn(photo.ownerDocument, 'createElement').mockReturnValueOnce(canvas);
    try {
        const result = await component.exportBlob({ width: 320, type: 'image/webp', quality: 0.8 });
        expect(result).toBe(blob);
        expect(drawImage).toHaveBeenCalledWith(photo, 200, 100, 400, 200, 0, 0, 320, 160);
        expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.8);
    } finally {
        create.mockRestore();
    }
});

it('undoes a single crop command while leaving browser shortcuts alone after undo', async () => {
    const { fixture, viewport, photo, component } = await setupCropper();
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await fixture.whenStable();
    expect(component.crop().x).toBeGreaterThan(0.5);
    const undo = new KeyboardEvent('keydown', { key: 'z', metaKey: true, cancelable: true });
    viewport.dispatchEvent(undo);
    await fixture.whenStable();
    expect(component.crop().x).toBe(0.5);
    expect(undo.defaultPrevented).toBe(true);
    const ignored = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true });
    viewport.dispatchEvent(ignored);
    expect(ignored.defaultPrevented).toBe(false);
});

it('lets users enter precise fractions only on movable axes, then undo on the frame', async () => {
    const { fixture, root, photo, component, viewport } = await setupCropper();
    expect(root.querySelector('input[type="number"]')).toBeNull();
    fixture.componentRef.setInput('positionLabels', { x: 'Horizontal', y: 'Vertical' });
    photo.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    const fields = root.querySelectorAll<HTMLInputElement>('input[type="number"]');
    expect(fields.length).toBe(2);
    expect(fields[0].disabled).toBe(false);
    expect(fields[1].disabled).toBe(true);
    fields[0].value = '0.63254';
    fields[0].dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(component.crop().x).toBe(0.63254);
    fields[0].value = '';
    fields[0].dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(fields[0].value).toBe('0.63254');
    viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    await fixture.whenStable();
    expect(component.crop().x).toBe(0.5);
    expect(fields[0].value).toBe('0.5');
});
