import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiTreeComponent, type UiTreeNode } from '@ui/components/tree';

/**
 * Section tree with controlled expansion, keyboard navigation, and a collapse-all action.
 * Selecting a section leaves the URL unchanged.
 */
@Component({
    selector: 'iex-tree-explorer',
    imports: [UiTreeComponent, UiButtonComponent],
    template: `
        <div class="grid min-w-0 gap-3">
            <header class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="font-medium">{{ heading() }}</h2>
                <button
                    uiButton
                    type="button"
                    variant="outline"
                    size="sm"
                    [disabled]="!expanded().length"
                    (click)="expanded.set([])"
                >
                    {{ collapseLabel() }}
                </button>
            </header>
            <ui-tree
                [aria-label]="heading()"
                [nodes]="nodes()"
                [(expandedIds)]="expanded"
                [(selectedIds)]="selected"
                (activated)="opened.emit($event)"
            />
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreeExplorerComponent {
    readonly nodes = input.required<readonly UiTreeNode[]>();
    readonly heading = input<string>($localize`:@@iex.block.sections:Разделы`);
    readonly collapseLabel = input<string>($localize`:@@iex.block.collapse:Свернуть всё`);
    readonly expanded = model<readonly string[]>([]);
    readonly selected = model<readonly string[]>([]);
    readonly opened = output<UiTreeNode>();
}
