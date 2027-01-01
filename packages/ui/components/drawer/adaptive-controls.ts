import { injectUiText } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ViewContainerRef,
    inject,
    signal,
    untracked,
} from '@angular/core';
import type { ComponentRef, Provider } from '@angular/core';
import { UI_ADAPTIVE_CONTROLS } from '../../core/overlay/adaptive';
import type {
    UiAdaptiveOptions,
    UiPanelOptions,
    UiPanelRenderer,
    UiPanelTarget,
} from '../../core/overlay/adaptive';
import type { UiAnchoredOverlay } from '../../core/overlay/anchored-overlay';
import { getConnectedOverlayViewport } from '../../core/overlay/connected-viewport';
import { registerUiLayer, uiLayerOwnsEvent } from '../../core/overlay/layer.directive';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiAdaptiveContentComponent } from './adaptive-content.component';
import type { DrawerSession } from './adaptive-content.component';
import { UI_HOST } from '../../core/behavior/host';
import { UI_LAYOUT } from '../../core/behavior/layout';
import { uiInspection } from '../../utils/inspection';
import { panelDecision } from './adaptive-layout';
import { isDrawerToasterTarget } from './drawer-dom';

export type {
    UiAdaptiveOptions,
    UiPanelPresentation,
    UiPanelTask,
} from '../../core/overlay/adaptive';

/**
 * Enables adaptive pickers within the current injector. Nested providers override only the
 * configured families. Installing an individual picker does not require this provider.
 *
 * @param options Local overrides for layout, localization and host navigation.
 * @returns A provider for an application, route or component subtree.
 * @example provideUiAdaptiveControls({ families: { select: 'drawer' } })
 */
export function provideUiAdaptiveControls(options: UiAdaptiveOptions = {}): Provider {
    return {
        provide: UI_ADAPTIVE_CONTROLS,
        useFactory: () => {
            const inherited = inject(UI_ADAPTIVE_CONTROLS, {
                optional: true,
                skipSelf: true,
            })?.options;
            const localHost = inject(UI_HOST, { self: true, optional: true });
            const listenBack =
                options.listenBack ??
                localHost?.listenBack ??
                inherited?.listenBack ??
                inject(UI_HOST, { optional: true })?.listenBack;
            const policy = {
                ...inherited,
                ...options,
                ...(listenBack ? { listenBack } : {}),
                families: { ...inherited?.families, ...options.families },
            };
            return {
                options: policy,
                create: (target: UiPanelTarget, layer: UiAnchoredOverlay): UiPanelRenderer =>
                    new AdaptivePanel(target, policy, layer),
            };
        },
    };
}

/**
 * Leave modal markup and gesture sizing in a deferred chunk until the first compact opening.
 * The model can change while the import is in flight or disappear with the owning picker.
 * @internal
 */
@Component({
    selector: 'ui-adaptive-panel',
    imports: [UiAdaptiveContentComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { style: 'display: contents' },
    template: `
        @defer (when session()) {
            @if (session(); as model) {
                <ui-adaptive-content [session]="model" />
            }
        }
    `,
})
class UiAdaptivePanelComponent {
    readonly session = signal<DrawerSession | null>(null);
}

/**
 * Reads the trigger's accessible label, including external labels attached to an input group.
 * Applications can supply an explicit panel name for highly customized controls.
 */
function panelTitle(anchor: HTMLElement, fallback: string): string {
    const field = anchor.querySelector<HTMLElement>('[role="combobox"]') ?? anchor;
    const ids = field.getAttribute('aria-labelledby')?.split(/\s+/u) ?? [];
    const label = ids
        .map((id) => field.ownerDocument.getElementById(id)?.textContent)
        .join(' ')
        .trim();
    const native =
        field instanceof HTMLInputElement || field instanceof HTMLButtonElement
            ? field.labels?.item(0)
            : field.closest('label');
    return (
        label ||
        field.getAttribute('aria-label') ||
        native?.textContent?.trim() ||
        field.innerText?.trim() ||
        field.getAttribute('placeholder') ||
        fallback
    );
}

/**
 * Resolves an independent content boundary, skipping display-contents wrappers.
 */
function panelBoundary(element: HTMLElement): HTMLElement | null {
    const view = element.ownerDocument.defaultView;
    let parent = element.parentElement;
    while (parent && view?.getComputedStyle(parent).display === 'contents')
        parent = parent.parentElement;
    return parent;
}

/**
 * Compares the available content box against the breakpoint, excluding both padding edges.
 */
function contentWidth(element: HTMLElement, view: Window): number {
    const style = view.getComputedStyle(element);
    return Math.max(
        0,
        element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
    );
}

/**
 * Coordinates the two renderers for one interaction. Only an open panel observes layout.
 * Visual viewport updates within a modal are handled by the Drawer controller itself.
 */
class AdaptivePanel implements UiPanelRenderer {
    private readonly inspection = uiInspection();
    private report: (() => readonly string[]) | undefined;
    private readonly text = injectUiText();
    private readonly container = inject(ViewContainerRef);
    private readonly touchTargets = inject(UI_LAYOUT).touchTargets;
    private readonly id = inject(UiIdGenerator).getId('ui-adaptive-');
    private host: ComponentRef<UiAdaptivePanelComponent> | null = null;
    private options: UiPanelOptions | null = null;
    private cancel: (() => void) | null = null;
    private releasePending: (() => void) | null = null;
    private dialog: HTMLElement | null = null;
    private panel: HTMLElement | null = null;
    private composing = false;
    private width = 0;
    private fullscreen = false;
    private caret: {
        start: number;
        end: number;
        direction: 'forward' | 'backward' | 'none';
    } | null = null;
    private boundary: HTMLElement | null = null;
    readonly direction: UiAnchoredOverlay['direction'];
    readonly placedSide: UiAnchoredOverlay['placedSide'];

    /**
     * Binds outstanding listeners and the dynamic shell to the requesting Angular view.
     */
    constructor(
        private readonly target: UiPanelTarget,
        private readonly policy: UiAdaptiveOptions,
        private readonly anchored: UiAnchoredOverlay,
    ) {
        this.direction = anchored.direction;
        this.placedSide = anchored.placedSide;
        inject(DestroyRef).onDestroy(() => {
            this.cancel?.();
            this.releasePending?.();
            this.options = null;
            this.target.dialogId.set(null);
        });
    }

    /**
     * Uses the Drawer as the event owner, including header actions and nested portals.
     */
    owns(event: Event): boolean {
        return this.host ? uiLayerOwnsEvent(event, this.dialog) : this.anchored.owns(event);
    }

    /**
     * Returns the family's panel rather than the surrounding header.
     */
    getPanel(): HTMLElement | null {
        return this.host ? this.panel : this.anchored.getPanel();
    }

    /**
     * Avoids subscribing form effects to internal overlay and CDK signals.
     */
    synchronize(options: UiPanelOptions): void {
        untracked(() => this.update(options));
    }

    /**
     * Reuses the current shell during search and selection. A responsive switch disposes only
     * the old renderer. It never emits a close request or changes the selection.
     */
    private update(options: UiPanelOptions): void {
        const previous = this.options;
        this.options = options;
        const anchor = options.anchor;
        const view = anchor?.ownerDocument.defaultView;
        if (!options.open || !anchor || !view) {
            this.cancel?.();
            this.cancel = null;
            this.composing = false;
            this.caret = null;
            this.detach();
            if (options.connected) options.connected(options.open && !!anchor);
            else this.anchored.synchronize(options);
            return;
        }
        if (!this.cancel || previous?.anchor !== anchor) {
            this.cancel?.();
            this.watch(anchor);
            this.width = 0;
        }
        const viewport = getConnectedOverlayViewport(anchor.ownerDocument);
        const width = this.boundary
            ? Math.min(viewport.layoutWidth, contentWidth(this.boundary, view))
            : viewport.layoutWidth;
        const changed = this.width !== width || previous?.presentation !== options.presentation;
        this.width = width;
        const rect = anchor.getBoundingClientRect();
        const available =
            Math.max(rect.top - viewport.top, viewport.top + viewport.height - rect.bottom) -
            options.sideOffset -
            options.collisionPadding;
        if (this.composing) return;
        const { mode, reason } = panelDecision(
            { ...options, width, available, height: viewport.height, search: !!options.search },
            this.policy,
        );
        if (this.inspection) {
            const source = this.policy.widthSource ?? 'viewport';
            const task = options.task;
            const breakpoint = this.policy.breakpoint ?? 768;
            this.report = () => [
                task + ' · ' + mode + ' · ' + reason,
                source + ' ' + Math.round(width) + 'px · breakpoint ' + breakpoint + 'px',
                'viewport ' +
                    viewport.layoutWidth +
                    'px · available ' +
                    Math.round(available) +
                    'px',
            ];
            this.inspection.set(anchor, this.report);
            this.inspection.set(this.target.element, this.report);
            if (this.panel) this.inspection.set(this.panel, this.report);
        }
        if (mode === 'anchored' && (changed || !this.host)) {
            if (this.host) this.rememberCaret(anchor);
            this.detach();
            if (options.connected) {
                options.connected(true);
                return;
            }
            this.anchored.synchronize({
                ...options,
                onOpen: (panel) => {
                    if (this.report) this.inspection?.set(panel, this.report);
                    options.onOpen?.(panel);
                    this.restoreCaret(panel, anchor);
                },
            });
            return;
        }
        if (!this.host || changed) this.fullscreen = mode === 'fullscreen';
        if (!this.host) {
            if (this.anchored.getPanel()) this.rememberCaret(anchor);
            // Removing a focused option can fire focusout synchronously in Chromium. Mark the
            // modal transition before disposing the anchor so the family keeps its open draft.
            this.target.dialogId.set(this.id + '-content');
            options.connected?.(false);
            this.anchored.dispose();
            this.direction.set(view.getComputedStyle(anchor).direction === 'rtl' ? 'rtl' : 'ltr');
            this.host = this.container.createComponent(UiAdaptivePanelComponent);
            this.listenUntilMount(this.host.location.nativeElement);
        }
        this.host.instance.session.set({
            id: this.id,
            title:
                options.label ??
                panelTitle(
                    anchor,
                    this.policy.panelLabel ??
                        this.text('ui.panel.title', 'Options', 'Options', 'Варианты'),
                ),
            action: () => this.actionLabel(options),
            policy: this.policy,
            panel: options,
            fullscreen: this.fullscreen,
            touch:
                this.touchTargets !== 'inherit' &&
                !anchor.closest('[data-ui-task], [data-ui-density]'),
            mount: (body) => this.mount(body),
        });
    }

    /**
     * Keeps the picker above its parent while the first Drawer import is pending.
     * Removing the connected panel can move focus to the document body, so the trigger
     * alone cannot receive Escape. The mounted Drawer takes over keyboard handling.
     *
     * @param shell Deferred component host for this opening only.
     */
    private listenUntilMount(shell: HTMLElement): void {
        const owner = shell.ownerDocument;
        this.dialog = shell;
        /**
         * A second key can arrive after dismissal but before the shell is destroyed.
         */
        const acceptsKeydown = (): boolean =>
            this.options?.open === true && this.options.acceptsKeydown?.() !== false;
        const unregister = registerUiLayer(shell, undefined, acceptsKeydown);
        /**
         * Respect dismissal settings, IME composition and any newer layer opened during loading.
         */
        const dismiss = (event: KeyboardEvent): void => {
            if (
                event.key !== 'Escape' ||
                event.defaultPrevented ||
                event.isComposing ||
                event.keyCode === 229 ||
                !acceptsKeydown() ||
                this.options?.closeOnEscape === false ||
                isDrawerToasterTarget(event.target, owner) ||
                !uiLayerOwnsEvent(event, shell)
            ) {
                return;
            }
            event.preventDefault();
            this.options?.dismiss();
        };
        owner.addEventListener('keydown', dismiss);
        this.releasePending = () => {
            owner.removeEventListener('keydown', dismiss);
            unregister();
            this.releasePending = null;
        };
    }

    /**
     * Names the dismissal action according to whether a parent level or live selection exists.
     */
    private actionLabel(options: UiPanelOptions): string {
        if (options.nested)
            return this.policy.backLabel ?? this.text('ui.panel.back', 'Back', 'Back', 'Назад');
        if (options.selectedCount !== undefined)
            return this.policy.doneLabel ?? this.text('ui.panel.done', 'Done', 'Done', 'Готово');
        return this.policy.closeLabel ?? this.text('ui.panel.close', 'Close', 'Close', 'Закрыть');
    }

    /**
     * Reports one mount after the inner template has rendered. A modal never reuses the
     * connected placement callback since its width belongs to the visible viewport.
     */
    private mount(body: HTMLElement): void {
        const panel = body.querySelector<HTMLElement>('.results > *');
        if (!panel || !this.host || this.panel === panel) return;
        this.releasePending?.();
        this.dialog = body.closest('[role="dialog"]');
        this.panel = panel;
        if (this.report) this.inspection?.set(panel, this.report);
        this.options?.onPanelChange?.(panel);
        this.options?.onOpen?.(panel);
        if (this.options?.anchor) this.restoreCaret(panel, this.options.anchor);
    }

    /**
     * Saves a text selection only for the editor owned by the moving picker.
     * A selection in an unrelated control must never transfer to this interaction.
     */
    private rememberCaret(anchor: HTMLElement): void {
        const editor = anchor.ownerDocument.activeElement;
        if (
            !(editor instanceof HTMLInputElement) ||
            !editor.matches('[role="combobox"], [data-ui-select-search-input]')
        )
            return;
        if (!anchor.contains(editor) && !this.getPanel()?.contains(editor)) return;
        if (editor.selectionStart === null || editor.selectionEnd === null) return;
        this.caret = {
            start: editor.selectionStart,
            end: editor.selectionEnd,
            direction: editor.selectionDirection ?? 'none',
        };
    }

    /**
     * Restores focus after the family's normal activation so it cannot overwrite the caret.
     */
    private restoreCaret(panel: HTMLElement, anchor: HTMLElement): void {
        const caret = this.caret;
        if (!caret) return;
        this.caret = null;
        const editor =
            panel.querySelector<HTMLInputElement>(
                'input[role="combobox"], [data-ui-select-search-input]',
            ) ??
            (anchor instanceof HTMLInputElement
                ? anchor
                : anchor.querySelector<HTMLInputElement>('input[role="combobox"]'));
        if (!editor || editor.selectionStart === null) return;
        editor.focus({ preventScroll: true });
        editor.setSelectionRange(caret.start, caret.end, caret.direction);
    }

    /**
     * Removes the modal synchronously before the same projected options move to another view.
     */
    private detach(): void {
        if (!this.host) return;
        this.releasePending?.();
        this.options?.onPanelChange?.(null);
        this.host.destroy();
        this.host = null;
        this.panel = null;
        this.dialog = null;
        this.target.dialogId.set(null);
    }

    /**
     * Coalesces rotation and parent resize in one frame. Defer moves throughout IME composition.
     * A host Back request is consumed only by the topmost mounted layer.
     */
    private watch(anchor: HTMLElement): void {
        const view = anchor.ownerDocument.defaultView;
        if (!view) return;
        const documentRef = anchor.ownerDocument;
        this.boundary =
            this.policy.widthSource === 'container' ? panelBoundary(this.target.element) : null;
        let frame = 0;
        /**
         * Combines layout notifications before measuring the next frame.
         */
        const schedule = (): void => {
            if (frame) return;
            frame = view.requestAnimationFrame(() => {
                frame = 0;
                if (this.options?.open) this.update(this.options);
            });
        };
        /**
         * Defers migration only while this picker owns the composing input.
         */
        const start = (event: Event): void => {
            if (
                event.target instanceof view.Node &&
                (anchor.contains(event.target) || this.getPanel()?.contains(event.target))
            ) {
                this.composing = true;
            }
        };
        /**
         * Reconsiders the latest measurements after the text is committed.
         */
        const end = (): void => {
            if (!this.composing) return;
            this.composing = false;
            this.width = 0;
            schedule();
        };
        const observer =
            this.boundary && view.ResizeObserver ? new view.ResizeObserver(schedule) : null;
        if (this.boundary) observer?.observe(this.boundary);
        view.addEventListener('resize', schedule);
        documentRef.addEventListener('compositionstart', start, true);
        documentRef.addEventListener('compositionend', end, true);
        const removeBack = this.policy.listenBack?.(() => {
            if (
                !this.options?.open ||
                this.options.closeOnEscape === false ||
                !this.owns(new view.Event('back'))
            )
                return false;
            this.options.dismiss();
            return true;
        });
        this.cancel = () => {
            if (frame) view.cancelAnimationFrame(frame);
            observer?.disconnect();
            view.removeEventListener('resize', schedule);
            documentRef.removeEventListener('compositionstart', start, true);
            documentRef.removeEventListener('compositionend', end, true);
            removeBack?.();
        };
    }
}
