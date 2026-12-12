export type UiClipboardState = 'idle' | 'success' | 'error';

export type UiClipboardSize = 'sm' | 'md' | 'lg';

export type UiClipboardVariant = 'icon' | 'button' | 'inline';

export type UiClipboardCopiedEvent = {
    value: string;
    copied: boolean;
};
