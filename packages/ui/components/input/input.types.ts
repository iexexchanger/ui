/**
 * Valid native `aria-invalid` states, including specific error types. Boolean values render as
 * ARIA strings.
 */
export type UiInputAriaInvalid = boolean | 'true' | 'false' | 'grammar' | 'spelling';

/**
 * Five Input heights are available, in pixels, at 28, 32, 40, 48, and 56. Both `default` and
 * `md` select the standard 40 px height.
 */
export type UiInputSize = 'xs' | 'sm' | 'default' | 'md' | 'lg' | 'xl';

/**
 * Text types supported by the clearable wrapper's string model. Use `input[uiInput]` for
 * `file`, `number`, `date`, and other native types.
 */
export type UiTextInputType = 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';

/**
 * Hints which on-screen keyboard to show. The input `type` and form rules determine the value
 * format.
 */
export type UiTextInputMode = 'none' | 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url';
