import type { UiDialogCloseOptions } from './dialog.types';

/**
 * Shares `ui-dialog-title`, `ui-dialog-description`, and `uiDialogClose` across declarative and
 * service dialogs. Depend on this context instead of injecting `UiDialogComponent` directly.
 * Service dialogs use CDK Overlay and have no `<ui-dialog>` root in the caller's template.
 */
export abstract class UiDialogContext {
    /** Returns the dialog content panel ID. */
    abstract getContentId(): string;

    /** Returns the fallback title ID. */
    abstract getFallbackTitleId(): string;

    /** Returns the fallback description ID. */
    abstract getFallbackDescriptionId(): string;

    /** Returns the registered title ID for `aria-labelledby`. */
    abstract getRegisteredTitleId(): string | null;

    /** Returns the registered description ID for `aria-describedby`. */
    abstract getRegisteredDescriptionId(): string | null;

    /** Registers the title with this dialog. */
    abstract registerTitle(id: string): void;

    /** Unregisters the dialog title. */
    abstract unregisterTitle(id: string): void;

    /** Registers the description with this dialog. */
    abstract registerDescription(id: string): void;

    /** Unregisters the dialog description. */
    abstract unregisterDescription(id: string): void;

    /** Whether the dialog is currently open. */
    abstract isOpen(): boolean;

    /** Closes the dialog. */
    abstract closeDialog(options?: UiDialogCloseOptions): void;
}
