/**
 * Crop position as a fraction of available travel within the source image. On each axis, 0
 * marks the left or top edge and 1 marks the opposite edge. At a zoom of 1, the image fills the
 * frame with no gaps.
 */
export interface UiImageCrop {
    readonly x: number;
    readonly y: number;
    readonly zoom: number;
}

/**
 * Rectangle in source pixels. Fractional coordinates keep the exported region aligned with the
 * visible crop boundary.
 */
export interface UiImageCropRect {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/**
 * Encoding options for local export. Width and crop aspect ratio determine the height. JPEG and
 * WebP quality ranges from 0 to 1.
 */
export interface UiImageCropExportOptions {
    readonly width?: number;
    readonly type?: 'image/png' | 'image/jpeg' | 'image/webp';
    readonly quality?: number;
}
