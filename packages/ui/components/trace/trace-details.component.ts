import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    PLATFORM_ID,
    computed,
    effect,
    inject,
    input,
} from '@angular/core';
import { cn } from '../../utils';
import { UiTraceStepComponent } from './trace-step.component';

/**
 * Keeps details mounted and uses native `hidden` when the step is collapsed. An expanded panel
 * forms a separate block spaced below the heading. Fields and nested components retain state
 * across toggles. Closing returns focus to the button only if focus was inside the panel.
 */
@Component({
    selector: 'ui-trace-details, [uiTraceDetails]',
    template: '<ng-content />',
    host: {
        'data-slot': 'trace-details',
        '[attr.id]': 'resolvedId()',
        '[hidden]': '!step.isOpen()',
        '[style.display]': 'step.isOpen() ? null : "none"',
        '[attr.inert]': 'step.isOpen() ? null : ""',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceDetailsComponent {
    protected readonly step = inject(UiTraceStepComponent);
    /** A custom ID reactively updates `aria-controls` on all of the step's buttons. */
    readonly id = input<string | null>(null);
    /** Detail classes control spacing and handle long content. */
    readonly className = input('', { alias: 'class' });
    protected readonly resolvedId = computed(() => this.id()?.trim() || this.defaultId);
    private readonly defaultId = this.step.defaultDetailsId;
    protected readonly hostClass = computed(() =>
        cn('block min-w-0 pt-2 text-sm text-muted-foreground wrap-break-word', this.className()),
    );

    /**
     * Registers the ARIA association and watches for collapse in the browser. The effect runs
     * before `hidden` changes so it can tell whether the panel contains focus.
     */
    constructor() {
        const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        const browser = isPlatformBrowser(inject(PLATFORM_ID));
        inject(DestroyRef).onDestroy(this.step.registerDetails(() => this.resolvedId()));
        effect(() => {
            if (
                !this.step.isOpen() &&
                browser &&
                element.contains(element.ownerDocument.activeElement)
            )
                this.step.focusTrigger();
        });
    }
}
