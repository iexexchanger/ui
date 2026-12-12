import type {
    UiToastId,
    UiToastOptions,
    UiToastPromiseMessages,
    UiToastTemplateContext,
    UiToastUpdate,
} from '../toast';

/**
 * Sonner message options compatible with the shared Toast engine. Include the destination
 * channel, styling, actions, and lifecycle callbacks.
 */
export type UiSonnerOptions = UiToastOptions;

/**
 * Partial message update that preserves the ID. Omitted fields keep their current values. Where
 * supported, `null` clears an option.
 */
export type UiSonnerUpdate = UiToastUpdate;

/**
 * Numeric ID in the shared Toast and Sonner queue. Both services accept it in `update` and
 * `dismiss`.
 */
export type UiSonnerId = UiToastId;

/**
 * Messages and synchronous renderers for the states of an asynchronous Sonner operation.
 * @typeParam TValue Operation result available to the success renderer and its description.
 */
export type UiSonnerPromiseMessages<TValue> = UiToastPromiseMessages<TValue>;

/**
 * Sonner template context with the entry's model and actions. Headless content uses the same
 * typed contract as a Toast template.
 */
export type UiSonnerTemplateContext = UiToastTemplateContext;
