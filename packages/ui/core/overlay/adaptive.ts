import {
    ElementRef,
    Injectable,
    InjectionToken,
    Injector,
    afterNextRender,
    afterRenderEffect,
    inject,
    signal,
} from '@angular/core';
import { uiLayerOwnsEvent } from './layer.directive';
import type { UiAnchoredOverlay } from './anchored-overlay';
import type { UiAnchoredOverlayOptions } from './anchored-overlay';

/**
 * Auto considers the anchor and layout boundary. Explicit modes override family defaults.
 */
export type UiPanelPresentation = 'auto' | 'anchored' | 'drawer' | 'fullscreen';

/**
 * Identifies the interaction, independently of the component selector or application route.
 */
export type UiPanelTask = 'select' | 'combobox' | 'menu' | 'calendar' | 'popover';

/**
 * Application or subtree policy. Widths are CSS pixels. A zero breakpoint disables the
 * compact-width rule while retaining the minimum-height check.
 */
export interface UiAdaptiveOptions {
    readonly breakpoint?: number;
    readonly widthSource?: 'viewport' | 'container';
    readonly presentation?: UiPanelPresentation | undefined;
    readonly families?: Partial<Record<UiPanelTask, UiPanelPresentation>>;
    readonly dialogs?: 'auto' | 'centered' | 'bottom' | 'fullscreen';
    readonly cascadeDrawer?: boolean;
    readonly panelLabel?: string;
    readonly doneLabel?: string;
    readonly closeLabel?: string;
    readonly backLabel?: string;
    /** Enable three snap positions for long lists. Defaults to true. */
    readonly expandable?: boolean;
    /** Offer local search above this item count. Zero disables automatic search. */
    readonly searchThreshold?: number;
    readonly expandLabel?: string;
    readonly collapseLabel?: string;
    /**
     * Subscribes while a layer is open. Stop dispatching as soon as one handler returns true.
     * Return a function that unregisters the handler from the native host.
     */
    readonly listenBack?: (handle: () => boolean) => () => void;
}

/**
 * Shares the mounted modal identity between the button and its popup without requiring
 * a dependency on Drawer. Each control provides a private instance.
 */
@Injectable()
export class UiPanelTarget {
    private readonly injector = inject(Injector);
    readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    readonly dialogId = signal<string | null>(null);

    /**
     * Waits for modal isolation to release the trigger. Anchored panels retain their original
     * microtask timing. Callers check that focus still belongs to this interaction.
     */
    restore(callback: () => void): void {
        if (this.dialogId()) {
            afterNextRender(() => queueMicrotask(callback), { injector: this.injector });
        } else {
            queueMicrotask(callback);
        }
    }
}

/**
 * A picker retains its original template and state in both presentations. The host supplies
 * the modal shell, handles dismissal and reports the active panel to the family.
 */
export interface UiPanelOptions extends UiAnchoredOverlayOptions {
    readonly task: UiPanelTask;
    readonly presentation?: UiPanelPresentation | undefined;
    readonly label?: string | null | undefined;
    readonly itemCount?: number;
    readonly selectedCount?: number | undefined;
    readonly search?: boolean;
    readonly nested?: boolean;
    readonly dismiss: () => void;
    readonly connected?: (open: boolean) => void;
    readonly closeOnEscape?: boolean;
    readonly closeOnOutside?: boolean;
}

/**
 * Minimal surface shared by the normal portal and an installed adaptive renderer.
 */
export interface UiPanelRenderer extends Pick<
    UiAnchoredOverlay,
    'direction' | 'placedSide' | 'owns' | 'getPanel'
> {
    synchronize(options: UiPanelOptions): void;
}

/**
 * The optional renderer is constructed in the requesting content's injection context.
 */
export const UI_ADAPTIVE_CONTROLS = new InjectionToken<{
    readonly options: UiAdaptiveOptions;
    readonly create: (target: UiPanelTarget, layer: UiAnchoredOverlay) => UiPanelRenderer;
}>('UI_ADAPTIVE_CONTROLS');

/**
 * Binds a native host's Back action to the active layer. Replacing its portal unsubscribes
 * the old layer. Server rendering and applications without a native adapter do no work.
 *
 * @param panel Reads the active overlay element or null between openings.
 * @param back Handles the event only after verifying that this is the topmost layer.
 */
export function bindUiHostBack(
    panel: () => HTMLElement | null | undefined,
    back: (event: Event) => boolean,
): void {
    const subscribe = inject(UI_ADAPTIVE_CONTROLS, { optional: true })?.options.listenBack;
    if (!subscribe) return;
    afterRenderEffect((cleanup) => {
        const current = panel();
        const view = current?.ownerDocument.defaultView;
        if (!current || !view) return;
        cleanup(
            subscribe(() => {
                const event = new view.Event('back');
                return current.isConnected && uiLayerOwnsEvent(event, current) && back(event);
            }),
        );
    });
}
