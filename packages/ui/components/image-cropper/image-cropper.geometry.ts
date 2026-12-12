import { clampNumber } from '../../utils/number';
import type { UiImageCrop, UiImageCropRect } from './image-cropper.types';

/**
 * CSS coordinates as percentages of the visible crop. Text direction has no effect on the
 * image's physical pixel coordinates.
 */
export interface CropPreview {
    readonly width: number;
    readonly height: number;
    readonly left: number;
    readonly top: number;
}

/**
 * Compares coordinates by value. A parent can respond to `cropChange` with an equivalent object
 * without interrupting the drag.
 */
export function sameCrop(first: UiImageCrop, second: UiImageCrop): boolean {
    return (
        Object.is(first.x, second.x) &&
        Object.is(first.y, second.y) &&
        Object.is(first.zoom, second.zoom)
    );
}

/**
 * Applies a keyboard command in the source image's physical coordinates. An axis with no
 * overflow has no room for movement.
 * @param current Current position after clamping.
 * @param preview Image dimensions as percentages of the visible crop.
 * @param key Name of the pressed key.
 * @param step Fraction of available travel to move the frame.
 * @returns Requested position before clamping, or `null` if the key should retain its default
 *     behavior.
 */
export function keyboardCrop(
    current: UiImageCrop,
    preview: CropPreview,
    key: string,
    step: number,
): UiImageCrop | null {
    switch (key) {
        case 'ArrowLeft':
            return preview.width > 100 ? { ...current, x: current.x - step } : null;
        case 'ArrowRight':
            return preview.width > 100 ? { ...current, x: current.x + step } : null;
        case 'ArrowUp':
            return preview.height > 100 ? { ...current, y: current.y - step } : null;
        case 'ArrowDown':
            return preview.height > 100 ? { ...current, y: current.y + step } : null;
        case '+':
        case '=':
            return { ...current, zoom: current.zoom + 0.1 };
        case '-':
            return { ...current, zoom: current.zoom - 0.1 };
        default:
            return null;
    }
}

/**
 * Normalizes inputs without writing corrections back to the application's model.
 * @param crop Position supplied by the parent or chosen by the user.
 * @param maxZoom Maximum zoom relative to the scale that fills the frame.
 */
export function normalizeCrop(crop: UiImageCrop, maxZoom: number): UiImageCrop {
    return {
        x: Number.isFinite(crop.x) ? clampNumber(crop.x, 0, 1) : 0.5,
        y: Number.isFinite(crop.y) ? clampNumber(crop.y, 0, 1) : 0.5,
        zoom: Number.isFinite(crop.zoom) ? clampNumber(crop.zoom, 1, maxZoom) : 1,
    };
}

/**
 * Finds the largest rectangle of the requested aspect ratio that fits inside the source, scales
 * it down for zoom, and distributes the remaining space on either side.
 * @param width Source width in pixels.
 * @param height Source height in pixels.
 * @param ratio Frame width divided by height.
 * @param crop Clamped position and zoom.
 */
export function cropRectangle(
    width: number,
    height: number,
    ratio: number,
    crop: UiImageCrop,
): UiImageCropRect {
    const frameWidth = Math.min(width, height * ratio) / crop.zoom;
    const frameHeight = Math.min(height, width / ratio) / crop.zoom;
    return {
        x: (width - frameWidth) * crop.x,
        y: (height - frameHeight) * crop.y,
        width: frameWidth,
        height: frameHeight,
    };
}

/**
 * Converts a pixel rectangle to percentages so container resizing requires no DOM observer or
 * coordinate updates.
 */
export function previewStyles(width: number, height: number, rect: UiImageCropRect): CropPreview {
    return {
        width: (100 * width) / rect.width,
        height: (100 * height) / rect.height,
        left: (-100 * rect.x) / rect.width,
        top: (-100 * rect.y) / rect.height,
    };
}
