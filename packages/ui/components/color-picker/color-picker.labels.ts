import { sourceText, type UiText } from '../../utils/locale';
import type { UiColorPickerLabels } from './color-picker.types';

/**
 * Reads the active translation when creating the picker. Keeps strings isolated between SSR
 * requests and falls back to Russian labels in untranslated applications.
 *
 * @returns All labels for fields, sliders, and picker tools.
 */
export function colorPickerLabels(text: UiText = sourceText): UiColorPickerLabels {
    return {
        picker: text('ui.colorPicker.picker', $localize`:@@ui.colorPicker.picker:Выбор цвета`, 'Color picker'),
        area: text('ui.colorPicker.area', $localize`:@@ui.colorPicker.area:Насыщенность и яркость`, 'Saturation and brightness'),
        hue: text('ui.colorPicker.hue', $localize`:@@ui.colorPicker.hue:Оттенок`, 'Hue'),
        saturation: text('ui.colorPicker.saturation', $localize`:@@ui.colorPicker.saturation:Насыщенность`, 'Saturation'),
        brightness: text('ui.colorPicker.brightness', $localize`:@@ui.colorPicker.brightness:Яркость`, 'Brightness'),
        alpha: text('ui.colorPicker.alpha', $localize`:@@ui.colorPicker.alpha:Непрозрачность`, 'Opacity'),
        format: text('ui.colorPicker.format', $localize`:@@ui.colorPicker.format:Формат цвета`, 'Color format'),
        hex: text('ui.colorPicker.hex', $localize`:@@ui.colorPicker.hex:HEX-код цвета`, 'Hex color'),
        red: text('ui.colorPicker.red', $localize`:@@ui.colorPicker.red:Красный`, 'Red'),
        green: text('ui.colorPicker.green', $localize`:@@ui.colorPicker.green:Зелёный`, 'Green'),
        blue: text('ui.colorPicker.blue', $localize`:@@ui.colorPicker.blue:Синий`, 'Blue'),
        lightness: text('ui.colorPicker.lightness', $localize`:@@ui.colorPicker.lightness:Светлота`, 'Lightness'),
        palette: text('ui.colorPicker.palette', $localize`:@@ui.colorPicker.palette:Образцы цветов`, 'Swatches'),
        eyedropper: text('ui.colorPicker.eyedropper', $localize`:@@ui.colorPicker.eyedropper:Выбрать цвет с экрана`, 'Pick a color from the screen'),
        eyedropperError: text('ui.colorPicker.eyedropperError', $localize`:@@ui.colorPicker.eyedropperError:Не удалось выбрать цвет с экрана. Попробуйте ещё раз.`, 'Unable to pick a screen color. Try again.'),
        invalidHex: text('ui.colorPicker.invalidHex', $localize`:@@ui.colorPicker.invalidHex:Введите корректный HEX-код цвета.`, 'Enter a valid hex color.'),
    };
}
