import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiTreeComponent, type UiTreeNode } from '@ui/components/tree';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Preserves folder expansion and selection independently while browsing the file tree. The RTL
 * example uses the same data to demonstrate mirrored arrow keys.
 */
@Component({
    selector: 'iex-tree-detailed-examples',
    imports: [ExampleCardComponent, UiTreeComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="tree-examples"
            title="Tree"
            description="Expand folders with the arrow keys, type a name or select multiple items with Space."
            packageName="@ui/components/tree"
        >
            <div class="grid w-full min-w-0 gap-3">
                <ui-tree
                    aria-label="Project files"
                    [nodes]="files"
                    selectionMode="multiple"
                    [(expandedIds)]="expanded"
                    [(selectedIds)]="selection"
                    class="max-h-72"
                />
                <p class="text-sm text-muted-foreground" role="status">
                    {{ selection().length }} selected · {{ expanded().length }} open folders
                </p>
                <details>
                    <summary class="cursor-pointer text-sm font-medium">
                        Compact, right to left
                    </summary>
                    <ui-tree
                        dir="rtl"
                        class="mt-2"
                        density="compact"
                        aria-label="Project files, right to left"
                        [nodes]="files"
                        [expandedIds]="['docs']"
                    />
                </details>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreeDetailedExamplesComponent {
    protected readonly files: readonly UiTreeNode[] = [
        {
            id: 'docs',
            label: 'Documentation',
            children: [
                { id: 'intro', label: 'Getting started' },
                {
                    id: 'guides',
                    label: 'Guides',
                    children: [
                        { id: 'forms', label: 'Forms' },
                        { id: 'navigation', label: 'Navigation' },
                    ],
                },
                { id: 'archive', label: 'Archive', disabled: true },
            ],
        },
        {
            id: 'assets',
            label: 'Assets',
            children: [
                { id: 'icons', label: 'Icons' },
                { id: 'fonts', label: 'Fonts' },
            ],
        },
        { id: 'notes', label: 'Release notes' },
    ];
    protected readonly expanded = signal<readonly string[]>(['docs']);
    protected readonly selection = signal<readonly string[]>(['intro']);
}
