import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterNextRender,
    computed,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';

import { observeContentChanges } from '../../utils';
import { UiAlertDialogComponent } from './alert-dialog.component';

/**
 * Opens the parent confirmation dialog. A projected button or link handles its own keyboard
 * interaction and receives focus when the dialog closes.
 */
@Component({
    selector: 'ui-alert-dialog-trigger',
    template: `
        <span
            #trigger
            [attr.role]="hasInteractiveChild() ? null : 'button'"
            [attr.tabindex]="hasInteractiveChild() ? null : 0"
            class="inline-flex w-fit"
            (click)="openDialog($event)"
            (keydown.enter)="openDialogFromKeyboard($event)"
            (keydown.space)="openDialogFromKeyboard($event)"
        >
            <ng-content />
        </span>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    host: {
        'data-slot': 'alert-dialog-trigger',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogTriggerComponent implements OnDestroy {
    /**
     * Parent confirmation dialog.
     */
    private readonly dialog = inject(UiAlertDialogComponent);

    /**
     * Wrapper for projected content.
     */
    private readonly triggerRef = viewChild.required<ElementRef<HTMLElement>>('trigger');

    private readonly target = signal<HTMLElement | null>(null);
    protected readonly hasInteractiveChild = computed(() => {
        const target = this.target();
        return target !== null && target !== this.triggerRef().nativeElement;
    });
    private stopObservingContent: (() => void) | null = null;

    /**
     * Finds the native button and tracks conditional replacements in the projected template.
     */
    constructor() {
        afterNextRender(() => {
            const wrapper = this.triggerRef().nativeElement;
            const synchronizeTarget = (): void => {
                const child = wrapper.querySelector<HTMLElement>(
                    'button, a[href], input, [role="button"], [tabindex]',
                );
                const target = child ?? wrapper;
                this.target.set(target);
                this.dialog.registerTrigger(target);
            };
            synchronizeTarget();
            // A conditional button can appear or disappear after the first render. Update
            // registration only when the projected DOM changes.
            this.stopObservingContent = observeContentChanges(wrapper, synchronizeTarget);
        });
    }

    /**
     * Stops observing content and unregisters the trigger on destruction.
     */
    public ngOnDestroy(): void {
        this.stopObservingContent?.();
        this.stopObservingContent = null;
        const target = this.target();
        if (target) {
            this.dialog.unregisterTrigger(target);
            this.target.set(null);
        }
    }

    /**
     * Opens the dialog when the projected content is clicked.
     */
    protected openDialog(event: MouseEvent): void {
        const target = event.target;
        if (
            event.defaultPrevented ||
            (target instanceof Element && target.closest(':disabled, [aria-disabled="true"]'))
        ) {
            return;
        }
        const trigger = this.target();
        if (trigger) {
            this.dialog.registerTrigger(trigger);
        }
        this.dialog.openDialog();
    }

    /**
     * Adds keyboard activation only to noninteractive content. Native buttons already generate
     * clicks on Enter and Space, so handling their bubbled keydown would fire twice.
     *
     * @param event Keyboard event on the trigger.
     */
    protected openDialogFromKeyboard(event: Event): void {
        if (event.defaultPrevented || this.hasInteractiveChild()) {
            return;
        }

        event.preventDefault();
        this.dialog.openDialog();
    }
}
