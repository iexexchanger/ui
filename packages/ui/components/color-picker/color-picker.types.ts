/**
 * Accessible names and error messages for the picker. Callers can override individual labels
 * independently of the application language.
 */
export interface UiColorPickerLabels {
    readonly picker: string;
    readonly area: string;
    readonly hue: string;
    readonly saturation: string;
    readonly brightness: string;
    readonly alpha: string;
    readonly format: string;
    readonly hex: string;
    readonly red: string;
    readonly green: string;
    readonly blue: string;
    readonly lightness: string;
    readonly palette: string;
    readonly eyedropper: string;
    readonly eyedropperError: string;
    readonly invalidHex: string;
}
