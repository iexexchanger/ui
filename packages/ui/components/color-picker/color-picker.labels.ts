import type { UiColorPickerLabels } from './color-picker.types';

/**
 * Reads the active translation when creating the picker. Keeps strings isolated between SSR
 * requests and falls back to Russian labels in untranslated applications.
 *
 * @returns All labels for fields, sliders, and picker tools.
 */
export function colorPickerLabels(): UiColorPickerLabels {
    return {
        picker: $localize`:@@ui.colorPicker.picker:Выбор цвета`,
        area: $localize`:@@ui.colorPicker.area:Насыщенность и яркость`,
        hue: $localize`:@@ui.colorPicker.hue:Оттенок`,
        saturation: $localize`:@@ui.colorPicker.saturation:Насыщенность`,
        brightness: $localize`:@@ui.colorPicker.brightness:Яркость`,
        alpha: $localize`:@@ui.colorPicker.alpha:Непрозрачность`,
        format: $localize`:@@ui.colorPicker.format:Формат цвета`,
        hex: $localize`:@@ui.colorPicker.hex:HEX-код цвета`,
        red: $localize`:@@ui.colorPicker.red:Красный`,
        green: $localize`:@@ui.colorPicker.green:Зелёный`,
        blue: $localize`:@@ui.colorPicker.blue:Синий`,
        lightness: $localize`:@@ui.colorPicker.lightness:Светлота`,
        palette: $localize`:@@ui.colorPicker.palette:Образцы цветов`,
        eyedropper: $localize`:@@ui.colorPicker.eyedropper:Выбрать цвет с экрана`,
        eyedropperError: $localize`:@@ui.colorPicker.eyedropperError:Не удалось выбрать цвет с экрана. Попробуйте ещё раз.`,
        invalidHex: $localize`:@@ui.colorPicker.invalidHex:Введите корректный HEX-код цвета.`,
    };
}
