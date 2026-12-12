import { ChangeDetectionStrategy, Component } from '@angular/core';
import type { AfterViewInit } from '@angular/core';
import { observeContentChanges } from '../../utils';
import { UiTooltipTriggerDirective } from './tooltip-trigger.directive';

/**
 * Compatibility wrapper for templates using `ui-tooltip-trigger`. Inherits native directive event
 * handling without nesting buttons. A focusable projected element becomes the anchor. Text and
 * disabled buttons get a focusable wrapper so Tab can reveal the explanation.
 */
@Component({
    selector: 'ui-tooltip-trigger',
    template: `
        <ng-content />
    `,
    styles: [':host { display: inline-flex; width: fit-content; }'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTooltipTriggerComponent extends UiTooltipTriggerDirective implements AfterViewInit {
    private stopObserving: (() => void) | null = null;

    /**
     * Defers registration until projected content is available.
     */
    override ngOnInit(): void {
        // Resolve the actual anchor in ngAfterViewInit to avoid registering a temporary one.
    }

    /**
     * Connects the initial button and observes only content changes.
     */
    ngAfterViewInit(): void {
        this.synchronizeTarget();
        this.stopObserving = observeContentChanges(this.element, () => this.synchronizeTarget());
    }

    /**
     * Disconnects the observer before unregistering the directive.
     */
    override ngOnDestroy(): void {
        this.stopObserving?.();
        this.stopObserving = null;
        super.ngOnDestroy();
    }

    /**
     * Keeps a single tab stop. Since a disabled native button cannot receive focus, its wrapper
     * opens the tooltip.
     */
    protected override resolveTarget(): HTMLElement {
        const target = this.element.querySelector<HTMLElement>(
            'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])',
        );
        if (target) {
            this.element.removeAttribute('tabindex');
            return target;
        }
        this.element.tabIndex = 0;
        return this.element;
    }
}
