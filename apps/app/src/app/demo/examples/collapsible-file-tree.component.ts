import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { ChevronRight, File, Folder } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiCollapsibleComponent,
    UiCollapsibleContentComponent,
    UiCollapsibleTriggerDirective,
} from '@ui/components/collapsible';
import {
    UiTabsComponent,
    UiTabsContentComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
} from '@ui/components/tabs';

/**
 * Describes a file and the declarations shown in Outline. The sample mirrors an Angular project
 * without reading from disk.
 */
interface ExampleFile {
    readonly name: string;
    readonly symbols: readonly string[];
}

/**
 * Models files and directories nested to any depth. Each directory owns its Collapsible state.
 */
interface ExampleFolder {
    readonly name: string;
    readonly items: readonly (ExampleFile | ExampleFolder)[];
}

/**
 * Displays the file selected in Explorer and its declarations in Outline. Hiding a tab or
 * collapsing a parent folder preserves nested expansion state. Native buttons retain standard
 * Tab navigation. An expanded folder points down regardless of the tree’s reading direction.
 */
@Component({
    selector: 'iex-collapsible-file-tree',
    imports: [
        NgTemplateOutlet,
        UiIconComponent,
        UiButtonComponent,
        UiCollapsibleComponent,
        UiCollapsibleContentComponent,
        UiCollapsibleTriggerDirective,
        UiTabsComponent,
        UiTabsContentComponent,
        UiTabsListComponent,
        UiTabsTriggerComponent,
    ],
    host: { class: 'block min-w-0', 'data-example': 'collapsible-tree' },
    template: `
        <ui-tabs defaultValue="explorer" class="mx-auto w-full min-w-0 max-w-sm">
            <ui-tabs-list class="w-full" aria-label="Project files">
                <button uiTabsTrigger value="explorer">Explorer</button>
                <button uiTabsTrigger value="outline">Outline</button>
            </ui-tabs-list>
            <ui-tabs-content value="explorer" keepMounted class="min-w-0">
                <ng-container
                    [ngTemplateOutlet]="branch"
                    [ngTemplateOutletContext]="{ $implicit: files }"
                />
            </ui-tabs-content>
            <ui-tabs-content
                value="outline"
                class="grid min-w-0 gap-2 px-2 py-1 text-sm wrap-anywhere"
            >
                <p class="font-medium">{{ selected().name }}</p>
                <ul class="grid gap-1 border-s ps-3 text-muted-foreground">
                    @for (symbol of selected().symbols; track symbol) {
                        <li>{{ symbol }}</li>
                    }
                </ul>
            </ui-tabs-content>
        </ui-tabs>

        <ng-template #branch let-entries>
            <ul class="grid min-w-0 gap-1">
                @for (entry of entries; track entry.name) {
                    <li class="min-w-0">
                        @if (entry.items) {
                            <ui-collapsible>
                                <button
                                    type="button"
                                    uiButton
                                    uiCollapsibleTrigger
                                    variant="ghost"
                                    size="sm"
                                    class="w-full justify-start transition-none"
                                >
                                    <ui-icon
                                        [icon]="icons.right"
                                        aria-hidden="true"
                                        class="transition-transform motion-reduce:transition-none [&:where(:dir(rtl))]:rotate-180 group-data-panel-open/button:rotate-90"
                                    />
                                    <ui-icon [icon]="icons.folder" aria-hidden="true" />
                                    {{ entry.name }}
                                </button>
                                <ui-collapsible-content
                                    keepMounted
                                    class="mt-1 ms-3 min-w-0 border-s ps-1"
                                >
                                    <ng-container
                                        [ngTemplateOutlet]="branch"
                                        [ngTemplateOutletContext]="{ $implicit: entry.items }"
                                    />
                                </ui-collapsible-content>
                            </ui-collapsible>
                        } @else {
                            <button
                                uiButton
                                type="button"
                                variant="ghost"
                                size="sm"
                                class="h-auto min-h-7 w-full min-w-0 justify-start py-1 text-start font-normal whitespace-normal aria-pressed:bg-accent"
                                [attr.aria-pressed]="selected() === entry"
                                (click)="selected.set(entry)"
                            >
                                <ui-icon [icon]="icons.file" aria-hidden="true" />
                                <span dir="ltr" class="min-w-0 wrap-anywhere">
                                    {{ entry.name }}
                                </span>
                            </button>
                        }
                    </li>
                }
            </ul>
        </ng-template>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollapsibleFileTreeComponent {
    private readonly application: ExampleFile = {
        name: 'app.component.ts',
        symbols: ['AppComponent', 'title'],
    };
    protected readonly selected = signal<ExampleFile>(this.application);
    protected readonly icons = { right: ChevronRight, folder: Folder, file: File };
    protected readonly files: readonly (ExampleFile | ExampleFolder)[] = [
        {
            name: 'components',
            items: [
                {
                    name: 'ui',
                    items: [
                        {
                            name: 'button.component.ts',
                            symbols: ['UiButtonComponent', 'variant', 'size'],
                        },
                        { name: 'card.component.ts', symbols: ['UiCardComponent'] },
                        { name: 'dialog.component.ts', symbols: ['UiDialogComponent', 'open'] },
                        { name: 'input.directive.ts', symbols: ['UiInputDirective'] },
                        { name: 'select.component.ts', symbols: ['UiSelectComponent', 'value'] },
                        { name: 'table.component.ts', symbols: ['UiTableComponent'] },
                    ],
                },
                { name: 'login-form.component.ts', symbols: ['LoginFormComponent', 'submit'] },
                {
                    name: 'register-form.component.ts',
                    symbols: ['RegisterFormComponent', 'submit'],
                },
            ],
        },
        {
            name: 'lib',
            items: [
                { name: 'utils.ts', symbols: ['formatDate'] },
                { name: 'cn.ts', symbols: ['cn'] },
                { name: 'api.ts', symbols: ['ApiResponse'] },
            ],
        },
        {
            name: 'services',
            items: [
                { name: 'media-query.service.ts', symbols: ['MediaQueryService'] },
                { name: 'local-storage.service.ts', symbols: ['LocalStorageService'] },
            ],
        },
        {
            name: 'types',
            items: [
                { name: 'index.d.ts', symbols: ['Options'] },
                { name: 'api.d.ts', symbols: ['Result'] },
            ],
        },
        {
            name: 'public',
            items: [
                { name: 'favicon.ico', symbols: ['Icon'] },
                { name: 'logo.svg', symbols: ['svg', 'path'] },
            ],
        },
        this.application,
        { name: 'app.routes.ts', symbols: ['routes'] },
        { name: 'styles.css', symbols: [':root', '.dark'] },
        { name: 'package.json', symbols: ['name', 'scripts', 'dependencies'] },
        { name: 'tsconfig.json', symbols: ['compilerOptions', 'angularCompilerOptions'] },
        { name: 'README.md', symbols: ['Installation', 'Usage'] },
        { name: '.gitignore', symbols: ['node_modules', 'dist'] },
    ];
}
