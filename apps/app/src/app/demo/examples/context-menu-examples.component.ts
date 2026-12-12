import {
    ChangeDetectionStrategy,
    Component,
    DOCUMENT,
    ElementRef,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Copy, Download, Ellipsis, FileText, Trash, Undo2, X } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import { UiContextMenuComponent, UiContextMenuTriggerDirective } from '@ui/components/context-menu';
import {
    UiDropdownMenuGroupComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuSeparatorComponent,
    UiDropdownMenuSubComponent,
    UiDropdownMenuSubContentComponent,
    UiDropdownMenuSubTriggerComponent,
} from '@ui/components/dropdown-menu';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * The document context menu and the actions button open the same panel. Copies and deleted
 * notes stay local to the demo. Export downloads only the displayed note without using a server
 * or an external app.
 */
@Component({
    selector: 'iex-context-menu-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiIconComponent,
        UiButtonComponent,
        UiContextMenuComponent,
        UiContextMenuTriggerDirective,
        UiDropdownMenuGroupComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuSeparatorComponent,
        UiDropdownMenuSubComponent,
        UiDropdownMenuSubContentComponent,
        UiDropdownMenuSubTriggerComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Context Menu"
            description="Right-click, press and hold, or use Shift + F10 to open a menu of actions."
            packageName="@ui/components/context-menu"
        >
            <div class="mx-auto grid w-full min-w-0 max-w-sm gap-2 text-start text-sm">
                <ui-context-menu
                    #menu
                    [disabled]="deleted()"
                    class="w-48 [&_button]:min-h-8 pointer-coarse:[&_button]:min-h-10"
                >
                    <div
                        uiContextMenuTrigger
                        role="group"
                        aria-label="Project notes"
                        aria-keyshortcuts="Shift+F10"
                        class="flex min-h-20 cursor-context-menu items-center gap-3 rounded-xl border border-border p-4 pe-14 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring [-webkit-touch-callout:none]"
                        [class.cursor-default]="deleted()"
                        [attr.aria-disabled]="deleted() ? 'true' : null"
                        [attr.tabindex]="deleted() ? -1 : 0"
                    >
                        <ui-icon
                            [icon]="icons.note"
                            aria-hidden="true"
                            class="text-lg text-muted-foreground"
                        />
                        <div class="min-w-0">
                            <p class="font-medium" [class.line-through]="deleted()">
                                Project notes
                            </p>
                            <p class="mt-0.5 text-xs text-muted-foreground" role="status">
                                {{ deleted() ? 'In Trash' : note }}
                            </p>
                        </div>
                    </div>
                    <button
                        #anchor
                        type="button"
                        uiButton
                        uiContextMenuTrigger
                        variant="ghost"
                        size="icon"
                        class="absolute end-2 top-1/2 -translate-y-1/2"
                        [attr.aria-label]="deleted() ? 'Restore note' : 'More actions'"
                        [title]="deleted() ? 'Restore note' : 'More actions'"
                        (click)="activate(menu)"
                    >
                        <ui-icon
                            [icon]="deleted() ? icons.restore : icons.more"
                            aria-hidden="true"
                        />
                    </button>
                    <ui-dropdown-menu-group aria-label="File actions">
                        <ui-dropdown-menu-item [disabled]="copied()" (selected)="copied.set(true)">
                            <ui-icon [icon]="icons.copy" aria-hidden="true" />
                            Duplicate
                        </ui-dropdown-menu-item>
                        <ui-dropdown-menu-sub>
                            <ui-dropdown-menu-sub-trigger>
                                <ui-icon [icon]="icons.download" aria-hidden="true" />
                                Export as
                            </ui-dropdown-menu-sub-trigger>
                            <ui-dropdown-menu-sub-content
                                class="w-36 [&_button]:min-h-8 pointer-coarse:[&_button]:min-h-10"
                            >
                                <ui-dropdown-menu-item (selected)="download('txt')">
                                    Plain text
                                </ui-dropdown-menu-item>
                                <ui-dropdown-menu-item (selected)="download('md')">
                                    Markdown
                                </ui-dropdown-menu-item>
                            </ui-dropdown-menu-sub-content>
                        </ui-dropdown-menu-sub>
                    </ui-dropdown-menu-group>
                    <ui-dropdown-menu-separator />
                    <ui-dropdown-menu-item variant="destructive" (selected)="deleted.set(true)">
                        <ui-icon [icon]="icons.delete" aria-hidden="true" />
                        Delete
                    </ui-dropdown-menu-item>
                </ui-context-menu>
                @if (copied()) {
                    <div
                        class="flex min-h-16 items-center gap-3 rounded-xl border border-border py-2 ps-4 pe-2"
                    >
                        <ui-icon
                            [icon]="icons.copy"
                            aria-hidden="true"
                            class="text-muted-foreground"
                        />
                        <div class="min-w-0 flex-1">
                            <p class="font-medium">Project notes copy</p>
                            <p class="mt-0.5 text-xs text-muted-foreground">{{ note }}</p>
                        </div>
                        <button
                            uiButton
                            variant="ghost"
                            size="icon"
                            type="button"
                            aria-label="Remove copy"
                            (click)="removeCopy()"
                        >
                            <ui-icon [icon]="icons.remove" aria-hidden="true" />
                        </button>
                    </div>
                }
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContextMenuDetailedExamplesComponent {
    private readonly document = inject(DOCUMENT);
    private readonly actions = viewChild.required('anchor', {
        read: ElementRef<HTMLButtonElement>,
    });
    protected readonly icons = {
        note: FileText,
        copy: Copy,
        download: Download,
        more: Ellipsis,
        delete: Trash,
        remove: X,
        restore: Undo2,
    };

    protected readonly note = 'Review the design on Friday.';
    protected readonly copied = signal(false);
    protected readonly deleted = signal(false);

    /**
     * Downloads the local note in the format selected from the submenu. A data URL handles the
     * short text without a Blob to track or release.
     *
     * @param extension File extension that determines the media type and heading format.
     */
    protected download(extension: 'txt' | 'md'): void {
        const link = this.document.createElement('a');
        const type = extension === 'md' ? 'text/markdown' : 'text/plain';
        const title = extension === 'md' ? '# Project notes' : 'Project notes';
        link.download = 'project-notes.' + extension;
        link.href =
            'data:' + type + ';charset=utf-8,' + encodeURIComponent(title + '\n\n' + this.note);
        link.click();
    }

    /**
     * Opens the menu beside the button. For a deleted note, the same button restores it and
     * remains available as a keyboard focus target.
     *
     * @param menu Context menu for the current document.
     */
    protected activate(menu: UiContextMenuComponent): void {
        const actions = this.actions().nativeElement;
        if (!this.deleted()) {
            menu.openFrom(actions, null);
            return;
        }
        this.deleted.set(false);
        actions.focus({ preventScroll: true });
    }

    /**
     * Returns focus to the original entry before removing its copy from the DOM.
     */
    protected removeCopy(): void {
        this.actions().nativeElement.focus({ preventScroll: true });
        this.copied.set(false);
    }
}
