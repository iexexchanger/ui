import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    InjectionToken,
    Injector,
    afterNextRender,
    computed,
    effect,
    inject,
    input,
    linkedSignal,
    signal,
    viewChild,
    type Provider,
    type Type,
} from '@angular/core';
import { injectUiText } from '../../utils/locale';
import { UiButtonComponent } from '../button/button.component';
import { UiDynamicChoiceComponent } from './choice.component';
import {
    uiChoiceValues,
    type UiDeferredPicker,
    type UiPickerContext,
    type UiPickerLoader,
} from './picker';
import { pickerFields, registerPicker, type PickerFamily } from './picker-registry';

const loaders = new Map<string, InjectionToken<UiPickerLoader>>();
for (const family of Object.values(pickerFields)) {
    const token = new InjectionToken<UiPickerLoader>('UI_PICKER_LOADER_' + family[0]);
    for (const field of family) loaders.set(field, token);
}

/**
 * Register only the lightweight trigger in the eager map. Each family has a separate
 * loader token so unrelated child providers cannot displace an inherited loader.
 * @internal
 */
export function registerDeferredPicker(family: PickerFamily, load: UiPickerLoader): Provider {
    return [
        registerPicker(family, UiDeferredPickerComponent),
        { provide: loaders.get(pickerFields[family][0]), useValue: load },
    ];
}

/**
 * Show the draft before a picker bundle is available. This component is imported
 * only by deferred entry points. A failed load falls back to the row's native editor.
 * @internal
 */
@Component({
    selector: 'ui-deferred-picker',
    imports: [NgComponentOutlet, NgTemplateOutlet, UiButtonComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './deferred-picker.component.html',
    host: { class: 'block min-w-0' },
})
class UiDeferredPickerComponent {
    private readonly injector = inject(Injector);
    private readonly trigger = viewChild.required<UiButtonComponent, ElementRef<HTMLButtonElement>>(
        'trigger',
        { read: ElementRef },
    );
    private readonly outlet = viewChild<NgComponentOutlet<UiDeferredPicker>>(NgComponentOutlet);
    protected readonly owner = inject(UiDynamicChoiceComponent);
    protected readonly text = injectUiText();

    /**
     * A live row draft, with the same name and label target before and after import.
     */
    readonly context = input.required<UiPickerContext>();
    private readonly field = computed(() => this.context().field);
    private readonly available = computed(() => !this.context().disabled && this.owner.active());
    private readonly request = signal<AbortController | null>(null);
    private removeOutside: (() => void) | null = null;
    protected readonly pending = computed(() => this.request() !== null);
    protected readonly loaded = linkedSignal({
        source: this.field,
        computation: (): Type<UiDeferredPicker> | null => null,
    });
    protected readonly failed = linkedSignal({ source: this.field, computation: () => false });
    protected readonly bindings = computed(() => ({ context: this.context() }));
    protected readonly missingRequiredValue = computed(
        () => this.context().required && !this.owner.valid(),
    );
    protected readonly values = computed(() => {
        const { field, $implicit } = this.context();
        if (field.type === 'multi-select') return uiChoiceValues($implicit) ?? [];
        if (field.type === 'date' || field.type === 'date-range') return [$implicit];
        return $implicit ? [$implicit] : [];
    });
    protected readonly caption = computed(() => {
        return (
            this.values()
                .map((id) => this.owner.optionLabels().get(id) ?? id)
                .join(', ') || this.text('uiSelect.placeholder', 'Select', 'Select', 'Выберите')
        );
    });

    /**
     * Keep a mounted picker through ordinary draft updates. Cancel only outstanding
     * work when the field changes, becomes unavailable or leaves the view.
     */
    constructor() {
        effect((cleanup) => {
            this.field();
            this.available();
            cleanup(() => this.cancel());
        });
    }

    /**
     * Keep browser validation on the required proxy and forward its focus to the button.
     */
    protected focusInvalid(event: Event): void {
        event.preventDefault();
        this.trigger().nativeElement.focus();
    }

    /**
     * Preserve keyboard focus during the import. Closing the row, leaving it or
     * pressing Escape invalidates the session even if import() cannot be aborted.
     */
    protected async activate(event?: Event): Promise<void> {
        const trigger = this.trigger().nativeElement;
        if (!this.available() || this.pending() || trigger.matches(':disabled')) return;
        const field = this.field();
        const token = loaders.get(field.type);
        if (!token) return;
        event?.preventDefault();
        trigger.focus({ preventScroll: true });
        const request = new AbortController();
        this.request.set(request);
        this.observeOutside(trigger);
        try {
            const component = await this.injector.get(token)(request.signal);
            if (request.signal.aborted) return;
            if (!this.available() || this.field() !== field) {
                this.cancel();
                return;
            }
            this.loaded.set(component);
            afterNextRender(
                () => {
                    if (request.signal.aborted) return;
                    this.finish();
                    if (this.available() && this.field() === field) {
                        this.outlet()?.componentInstance?.activate();
                    }
                },
                { injector: this.injector },
            );
        } catch {
            if (request.signal.aborted) return;
            this.finish();
            this.failed.set(true);
        }
    }

    /**
     * Chromium fires blur synchronously when Angular removes the trigger to mount
     * the loaded picker. With no new focus target, wait for that render to finish.
     * A real blur before the render still cancels the matching request.
     */
    protected onBlur(event: FocusEvent): void {
        const request = this.request();
        if (!request) return;
        if (!this.loaded() || event.relatedTarget) {
            this.cancel();
            return;
        }
        queueMicrotask(() => {
            if (this.request() === request) this.cancel();
        });
    }

    /**
     * An unhandled Escape must remain available to a containing overlay.
     */
    protected cancel(event?: Event): void {
        const request = this.request();
        if (!request) return;
        event?.preventDefault();
        event?.stopPropagation();
        this.finish();
        request.abort();
    }

    /**
     * A pointer press on a non-focusable surface can leave the trigger focused.
     * Keep watching until the loaded editor mounts so it cannot steal focus later.
     */
    private observeOutside(trigger: HTMLButtonElement): void {
        const owner = trigger.ownerDocument;
        /**
         * Leave a second press on the pending trigger inside the current request.
         */
        const dismiss = (event: PointerEvent): void => {
            if (!event.composedPath().includes(trigger)) this.cancel();
        };
        owner.addEventListener('pointerdown', dismiss, true);
        this.removeOutside = () => owner.removeEventListener('pointerdown', dismiss, true);
    }

    /**
     * Release the document listener on every exit, including successful imports.
     * Only an actual cancellation should notify the application's abort listener.
     */
    private finish(): void {
        this.removeOutside?.();
        this.removeOutside = null;
        this.request.set(null);
    }
}
