import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    linkedSignal,
    model,
    numberAttribute,
    output,
    untracked,
    viewChild,
} from '@angular/core';

import { UiIdGenerator } from '../../utils/id-generator';
import { clampNumber } from '../../utils/number';
import {
    cropRectangle,
    keyboardCrop,
    normalizeCrop,
    previewStyles,
    sameCrop,
} from './image-cropper.geometry';
import type { UiImageCrop, UiImageCropExportOptions, UiImageCropRect } from './image-cropper.types';

/**
 * Decoded image data. Intrinsic dimensions are independent of CSS.
 */
interface ImageSize {
    readonly width: number;
    readonly height: number;
}

/**
 * Snapshot of available travel along both axes at drag start. Store the caller's crop and its
 * clamped display separately for precise cancellation. The last write distinguishes dragging
 * from an independent parent update.
 */
interface CropGesture {
    readonly viewport: HTMLElement;
    readonly pointerId: number;
    readonly x: number;
    readonly y: number;
    readonly travelX: number;
    readonly travelY: number;
    readonly initial: UiImageCrop;
    readonly initialModel: UiImageCrop;
    readonly ratio: number;
    readonly limit: number;
    lastModel: UiImageCrop;
}

/**
 * Edits a source image region locally without uploading files. Position is stored as a fraction
 * of available travel and survives source replacement. CSS renders the preview. A canvas is
 * created only for export. Cross-origin export requires `crossOrigin` and read permission from
 * the source.
 */
@Component({
    selector: 'ui-image-cropper',
    exportAs: 'uiImageCropper',
    template: `
        <div
            #frame
            role="group"
            data-slot="image-cropper-viewport"
            class="relative overflow-hidden rounded-lg border bg-muted select-none
                focus-visible:outline-2 focus-visible:outline-ring"
            [class.touch-none]="interactive()"
            [class.cursor-grab]="interactive()"
            [style.aspect-ratio]="proportion()"
            [attr.tabindex]="interactive() ? 0 : -1"
            [attr.aria-label]="localizedLabel()"
            [attr.aria-disabled]="disabled() ? 'true' : null"
            [attr.aria-describedby]="hintId"
            (keydown)="onKeydown($event)"
            (pointerdown)="begin($event, frame)"
            (pointermove)="move($event)"
            (pointerup)="move($event); end(false, $event.pointerId)"
            (pointercancel)="end(true, $event.pointerId)"
            (lostpointercapture)="end(true, $event.pointerId)"
        >
            @for (source of sources(); track source) {
                <img
                    #photo
                    draggable="false"
                    [attr.crossorigin]="source.crossOrigin"
                    [src]="source.url"
                    [alt]="alt()"
                    [style.visibility]="preview() ? 'visible' : 'hidden'"
                    [style.width.%]="preview()?.width"
                    [style.height.%]="preview()?.height"
                    [style.left.%]="preview()?.left"
                    [style.top.%]="preview()?.top"
                    class="pointer-events-none absolute max-w-none"
                    (load)="loaded(photo)"
                    (error)="failed(photo)"
                />
            }
            @if (image() === 'error') {
                <p
                    role="status"
                    class="absolute inset-0 grid place-items-center p-3 text-center text-sm"
                >
                    {{ localizedErrorText() }}
                </p>
            }
        </div>
        <p [id]="hintId" class="text-xs text-muted-foreground">{{ localizedHint() }}</p>
        @if (positionLabels(); as labels) {
            <div class="flex flex-wrap gap-2 text-sm">
                @for (axis of axes; track axis) {
                    <label class="grid min-w-0 flex-1 gap-1">
                        {{ labels[axis] }}
                        <input
                            #coordinate
                            type="number"
                            min="0"
                            max="1"
                            step="any"
                            class="w-full min-w-0 rounded-md border bg-background px-2 py-1"
                            [value]="current()[axis]"
                            [disabled]="!canPosition(axis)"
                            (change)="changePosition(axis, coordinate)"
                        />
                    </label>
                }
            </div>
        }
        <div class="flex flex-wrap items-center gap-2 text-sm">
            <label class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                {{ localizedZoomLabel() }}
                <input
                    #slider
                    type="range"
                    class="min-w-12 flex-1 accent-primary pointer-coarse:min-h-11"
                    min="1"
                    step="0.01"
                    [max]="limit()"
                    [value]="current().zoom"
                    [disabled]="!interactive() || limit() === 1"
                    [attr.aria-valuetext]="zoomText()"
                    (input)="changeZoom(slider.valueAsNumber)"
                />
                <span class="tabular-nums">{{ zoomText() }}</span>
            </label>
            <button
                type="button"
                class="rounded-md border px-2 py-1 hover:bg-accent disabled:opacity-50"
                [disabled]="!interactive()"
                (click)="reset()"
            >
                {{ localizedResetLabel() }}
            </button>
        </div>
    `,
    host: {
        'data-slot': 'image-cropper',
        class: 'grid w-full min-w-0 grid-cols-1 gap-2',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiImageCropperComponent {
    /**
     * Image URL, including a local blob URL managed by the caller.
     */
    readonly src = input.required<string>();

    /**
     * Alternative text for the image, independent of control instructions.
     */
    readonly alt = input('');

    /**
     * Loading mode for a remote image. Defaults to standard `img` loading.
     */
    readonly crossOrigin = input<'anonymous' | 'use-credentials' | null>(null);

    /**
     * Crop width divided by height, from 0.01 to 100. Defaults to a square.
     */
    readonly ratio = input(1, { transform: numberAttribute });

    /**
     * Maximum zoom relative to the scale that fills the frame.
     */
    readonly maxZoom = input(4, { transform: numberAttribute });

    /**
     * Disables interaction while keeping the crop available for reading and export.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Optional labels for precise horizontal and vertical inputs. Each takes a fraction from
     * 0 to 1 of available travel. Omit the labels to keep only the frame and zoom controls.
     */
    readonly positionLabels = input<Readonly<Record<'x' | 'y', string>> | null>(null);

    /**
     * Position and zoom. The image starts centered until the first interaction.
     */
    readonly crop = model<UiImageCrop>({ x: 0.5, y: 0.5, zoom: 1 });

    /**
     * Initial visible rectangle once a new source loads successfully.
     */
    readonly ready = output<UiImageCropRect>();

    /**
     * Reports that the image is unavailable. The previous crop is no longer valid.
     */
    readonly loadError = output<void>();

    /** Accessible name for the drag area. */
    readonly label = input($localize`:@@uiImageCropper.label:Кадрирование изображения`);
    protected readonly localizedLabel = uiLabel(this.label, 'uiImageCropper.label', 'Crop image');

    /** Label for the native slider. */
    readonly zoomLabel = input($localize`:@@uiImageCropper.zoom:Масштаб`);
    protected readonly localizedZoomLabel = uiLabel(this.zoomLabel, 'uiImageCropper.zoom', 'Zoom');

    /** Label for the button that resets the zoom. */
    readonly resetLabel = input($localize`:@@uiImageCropper.reset:Сбросить`);
    protected readonly localizedResetLabel = uiLabel(this.resetLabel, 'uiImageCropper.reset', 'Reset');

    /** Fallback text when the image is unavailable. */
    readonly errorText = input(
        $localize`:@@uiImageCropper.error:Не удалось загрузить изображение.`,
    );
    protected readonly localizedErrorText = uiLabel(this.errorText, 'uiImageCropper.error', 'Unable to load the image.');

    /** Visible instructions associated with the frame through `aria-describedby`. */
    readonly hint = input(
        $localize`:@@uiImageCropper.hint:Перемещайте кадр стрелками, меняйте масштаб клавишами + и −.`,
    );
    protected readonly localizedHint = uiLabel(this.hint, 'uiImageCropper.hint', 'Use the arrow keys to move and + or − to zoom.');

    protected readonly axes = ['x', 'y'] as const;
    private undo: { readonly previous: UiImageCrop; readonly applied: UiImageCrop } | null = null;
    private readonly photo = viewChild<ElementRef<HTMLImageElement>>('photo');
    private gesture: CropGesture | null = null;
    protected readonly hintId = inject(UiIdGenerator).getId('ui-crop-hint-');
    protected readonly sources = computed(() => {
        const url = this.src();
        return url ? [{ url, crossOrigin: this.crossOrigin() }] : [];
    });
    protected readonly image = linkedSignal({
        source: this.sources,
        computation: (): ImageSize | 'error' | null => null,
    });
    protected readonly proportion = computed(() => {
        const ratio = this.ratio();
        return Number.isFinite(ratio) && ratio > 0 ? clampNumber(ratio, 0.01, 100) : 1;
    });
    protected readonly limit = computed(() => {
        const max = this.maxZoom();
        return Number.isFinite(max) ? clampNumber(max, 1, 100) : 4;
    });
    protected readonly current = computed(() => normalizeCrop(this.crop(), this.limit()));
    protected readonly zoomText = computed(() => Math.round(this.current().zoom * 100) + '%');
    private readonly rect = computed(() => {
        const image = this.image();
        if (!image || image === 'error') {
            return null;
        }
        return cropRectangle(image.width, image.height, this.proportion(), this.current());
    });
    protected readonly interactive = computed(() => !this.disabled() && this.rect() !== null);
    protected readonly preview = computed(() => {
        const image = this.image();
        const rect = this.rect();
        if (!rect || !image || image === 'error') {
            return null;
        }
        return previewStyles(image.width, image.height, rect);
    });

    /**
     * The request may have succeeded or failed before hydration. After the first browser
     * render, apply the same size checks and duplicate event handling as for a regular load.
     * Retain the last undo target during a drag until a new crop is committed or supplied.
     */
    constructor() {
        afterNextRender(() => {
            const photo = this.photo()?.nativeElement;
            if (photo?.complete) {
                this.loaded(photo);
            }
        });
        effect(() => {
            const interactive = this.interactive();
            const model = this.crop();
            const ratio = this.proportion();
            const limit = this.limit();
            const gesture = this.gesture;
            // A canceled pointer preview restores the previous crop, along with its undo target.
            const localDrag = gesture && sameCrop(gesture.lastModel, model);
            if (!interactive || (!localDrag && this.undo && !sameCrop(this.undo.applied, model))) {
                this.undo = null;
            }
            if (!gesture) return;
            if (!localDrag) {
                // The external crop supersedes the gesture snapshot. Rolling back would discard
                // the new data.
                untracked(() => this.end(false));
            } else if (!interactive || gesture.ratio !== ratio || gesture.limit !== limit) {
                untracked(() => this.end(true));
            }
        });
        inject(DestroyRef).onDestroy(() => this.end(false));
    }

    /**
     * @returns Crop in source pixels, or `null` until the image loads.
     */
    getCrop(): UiImageCropRect | null {
        return this.rect();
    }

    /**
     * Centers the image at the minimum zoom needed to fill the frame. Emits no change if the
     * crop already matches this position and scale.
     */
    reset(): void {
        if (this.interactive()) {
            this.end(false);
            const center = { x: 0.5, y: 0.5, zoom: 1 };
            if (!sameCrop(center, this.crop())) {
                this.undo = { previous: this.crop(), applied: center };
                this.crop.set(center);
            }
        }
    }

    /**
     * Encodes the current region locally. Each output dimension is capped at 4,096 pixels to
     * limit memory use.
     * @param options Output format, target width, and compression quality.
     * @returns A local file in a format supported by the browser.
     * @throws If the image or canvas context is unavailable or the browser denies access to
     *     pixel data.
     */
    async exportBlob(options: UiImageCropExportOptions = {}): Promise<Blob> {
        const photo = this.photo()?.nativeElement;
        const rect = this.getCrop();
        if (!photo || !rect) {
            throw new Error('Image is not ready.');
        }
        const requested = options.width ?? rect.width;
        if (!Number.isFinite(requested) || requested <= 0) {
            throw new RangeError('Image width must be finite and positive.');
        }
        const canvas = photo.ownerDocument.createElement('canvas');
        const ratio = rect.width / rect.height;
        canvas.width = Math.max(1, Math.round(Math.min(requested, 4096, 4096 * ratio)));
        canvas.height = clampNumber(Math.round(canvas.width / ratio), 1, 4096);
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('Canvas is unavailable.');
        }
        context.drawImage(
            photo,
            rect.x,
            rect.y,
            rect.width,
            rect.height,
            0,
            0,
            canvas.width,
            canvas.height,
        );
        return new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error('Image encoding failed.'));
                    }
                },
                options.type ?? 'image/png',
                options.quality,
            );
        });
    }

    /**
     * Reads dimensions only from the current element. A cache hit followed by a `load` event
     * produces a single notification.
     */
    protected loaded(photo: HTMLImageElement): void {
        if (this.photo()?.nativeElement !== photo || this.image()) {
            return;
        }
        if (!photo.naturalWidth || !photo.naturalHeight) {
            this.failed(photo);
            return;
        }
        this.image.set({ width: photo.naturalWidth, height: photo.naturalHeight });
        const rect = this.getCrop();
        if (rect) {
            this.ready.emit(rect);
        }
    }

    /**
     * A stale response from the previous request must leave the new crop untouched.
     */
    protected failed(photo: HTMLImageElement): void {
        if (this.photo()?.nativeElement === photo && this.image() !== 'error') {
            this.image.set('error');
            this.loadError.emit();
        }
    }

    /**
     * Disables exact positioning along axes where the entire source already fits the frame.
     */
    protected canPosition(axis: 'x' | 'y'): boolean {
        const preview = this.preview();
        if (!this.interactive() || !preview) return false;
        return (axis === 'x' ? preview.width : preview.height) > 100;
    }

    /**
     * Commits only a finished edit, so an empty field or a partially typed decimal cannot
     * overwrite the current crop. Native undo remains available while editing the number.
     */
    protected changePosition(axis: 'x' | 'y', field: HTMLInputElement): void {
        if (this.canPosition(axis) && Number.isFinite(field.valueAsNumber)) {
            this.applyControl({ ...this.current(), [axis]: field.valueAsNumber });
        }
        field.value = String(this.current()[axis]);
    }

    /**
     * Changes zoom while preserving the relative position along each axis.
     */
    protected changeZoom(zoom: number): void {
        if (this.interactive()) {
            this.applyControl({ ...this.current(), zoom });
        }
    }

    /**
     * Hands control to the keyboard or slider only when the crop changes. Subsequent events
     * from the previous pointer no longer affect the crop.
     * @param next Requested position or zoom before clamping.
     */
    private applyControl(next: UiImageCrop): void {
        const result = normalizeCrop(next, this.limit());
        if (!sameCrop(result, this.current())) {
            this.end(false);
            this.undo = { previous: this.crop(), applied: result };
            this.crop.set(result);
        }
    }

    /**
     * Arrow keys move the frame in source coordinates regardless of text direction. Shift
     * increases the step from 2% to 10% of available travel. The page can still scroll along an
     * axis with no room to move. Ctrl/Cmd+Z reverts the last committed local edit without
     * overriding a subsequently loaded image or an external crop.
     */
    protected onKeydown(event: KeyboardEvent): void {
        const preview = this.preview();
        if (
            !this.interactive() ||
            !preview ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey
        ) {
            return;
        }
        if (event.ctrlKey || event.metaKey) {
            if (
                this.undo &&
                !this.gesture &&
                !event.shiftKey &&
                event.ctrlKey !== event.metaKey &&
                event.key.toLowerCase() === 'z' &&
                sameCrop(this.crop(), this.undo.applied)
            ) {
                event.preventDefault();
                const previous = this.undo.previous;
                this.undo = null;
                this.crop.set(previous);
            }
            return;
        }
        if (event.key === 'Escape' && this.gesture) {
            event.preventDefault();
            event.stopPropagation();
            this.end(true);
            return;
        }
        const step = event.shiftKey ? 0.1 : 0.02;
        const next = keyboardCrop(this.current(), preview, event.key, step);
        if (next) {
            event.preventDefault();
            this.applyControl(next);
        }
    }

    /**
     * Captures the available travel once per gesture. Preview percentages are relative to the
     * inside of the frame. Map the on-screen scale to that inner area so the image follows the
     * pointer.
     */
    protected begin(event: PointerEvent, viewport: HTMLElement): void {
        const preview = this.preview();
        if (
            !preview ||
            !this.interactive() ||
            this.gesture ||
            !event.isPrimary ||
            event.button !== 0
        ) {
            return;
        }
        const bounds = viewport.getBoundingClientRect();
        const width = viewport.offsetWidth
            ? (bounds.width * viewport.clientWidth) / viewport.offsetWidth
            : bounds.width;
        const height = viewport.offsetHeight
            ? (bounds.height * viewport.clientHeight) / viewport.offsetHeight
            : bounds.height;
        event.preventDefault();
        viewport.focus({ preventScroll: true });
        viewport.setPointerCapture?.(event.pointerId);
        this.gesture = {
            viewport,
            pointerId: event.pointerId,
            initial: this.current(),
            initialModel: this.crop(),
            lastModel: this.crop(),
            ratio: this.proportion(),
            limit: this.limit(),
            x: event.clientX,
            y: event.clientY,
            travelX: width * (preview.width / 100 - 1),
            travelY: height * (preview.height / 100 - 1),
        };
    }

    /**
     * Dragging the image right moves the visible source region left. Apply the final
     * coordinates on release even if the browser skipped the last move event. Suppress
     * duplicate events at the edges.
     */
    protected move(event: PointerEvent): void {
        const gesture = this.gesture;
        if (!gesture || gesture.pointerId !== event.pointerId || !this.interactive()) {
            return;
        }
        const next = { ...gesture.initial };
        if (gesture.travelX > 0) {
            next.x -= (event.clientX - gesture.x) / gesture.travelX;
        }
        if (gesture.travelY > 0) {
            next.y -= (event.clientY - gesture.y) / gesture.travelY;
        }
        const result = normalizeCrop(next, this.limit());
        if (!sameCrop(result, this.current())) {
            gesture.lastModel = result;
            this.crop.set(result);
        }
    }

    /**
     * Releases the pointer when the gesture ends or the user leaves the page. Cancellation
     * restores the size and position at pointer down.
     */
    protected end(cancelled: boolean, pointerId?: number): void {
        const gesture = this.gesture;
        if (!gesture || (pointerId !== undefined && gesture.pointerId !== pointerId)) {
            return;
        }
        this.gesture = null;
        if (gesture.viewport.hasPointerCapture?.(gesture.pointerId)) {
            gesture.viewport.releasePointerCapture(gesture.pointerId);
        }
        if (sameCrop(gesture.lastModel, gesture.initialModel)) return;
        if (cancelled) {
            this.crop.set(gesture.initialModel);
        } else if (this.interactive() && sameCrop(this.crop(), gesture.lastModel)) {
            this.undo = { previous: gesture.initialModel, applied: gesture.lastModel };
        }
    }
}
