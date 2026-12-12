import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { CreditCard, FileOutput, Settings, Trash, User } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuTriggerDirective,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuCheckboxItemComponent,
    UiDropdownMenuRadioGroupComponent,
    UiDropdownMenuRadioItemComponent,
    UiDropdownMenuLabelComponent,
    UiDropdownMenuGroupComponent,
    UiDropdownMenuSeparatorComponent,
    UiDropdownMenuShortcutComponent,
    UiDropdownMenuSubComponent,
    UiDropdownMenuSubTriggerComponent,
    UiDropdownMenuSubContentComponent,
} from '@ui/components/dropdown-menu';
import type { UiDropdownMenuSide } from '@ui/components/dropdown-menu';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogDescriptionComponent,
} from '@ui/components/dialog';

/**
 * Demonstrates actions, toggles, nested navigation, and a long menu. Signals retain selections
 * between openings. All actions stay local.
 */
@Component({
    selector: 'iex-dropdown-menu-examples',
    imports: [
        UiIconComponent,
        UiButtonComponent,
        UiDropdownMenuComponent,
        UiDropdownMenuTriggerDirective,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuCheckboxItemComponent,
        UiDropdownMenuRadioGroupComponent,
        UiDropdownMenuRadioItemComponent,
        UiDropdownMenuLabelComponent,
        UiDropdownMenuGroupComponent,
        UiDropdownMenuSeparatorComponent,
        UiDropdownMenuShortcutComponent,
        UiDropdownMenuSubComponent,
        UiDropdownMenuSubTriggerComponent,
        UiDropdownMenuSubContentComponent,
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="min-w-0 space-y-8 rounded-xl bg-background text-foreground"
        >
            <div class="flex flex-wrap items-center gap-3">
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="dark()"
                    (click)="dark.set(!dark())"
                >
                    Dark Dropdown Menu theme
                </button>
                <p role="status" class="text-sm text-muted-foreground">{{ status() }}</p>
            </div>
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section data-example="menu-basic" class="space-y-3">
                    <h3 class="text-sm font-medium">Actions and keyboard shortcuts</h3>
                    <ui-dropdown-menu>
                        <button uiButton variant="outline" uiDropdownMenuTrigger>My account</button>
                        <ui-dropdown-menu-content class="w-56">
                            <ui-dropdown-menu-label>Account</ui-dropdown-menu-label>
                            <ui-dropdown-menu-group>
                                <ui-dropdown-menu-item (selected)="record('Profile')">
                                    <ui-icon [icon]="userIcon" />
                                    Profile
                                    <ui-dropdown-menu-shortcut>⇧⌘P</ui-dropdown-menu-shortcut>
                                </ui-dropdown-menu-item>
                                <ui-dropdown-menu-item (selected)="record('Payment')">
                                    <ui-icon [icon]="cardIcon" />
                                    Payment
                                    <ui-dropdown-menu-shortcut>⌘B</ui-dropdown-menu-shortcut>
                                </ui-dropdown-menu-item>
                                <ui-dropdown-menu-item (selected)="record('Settings')">
                                    <ui-icon [icon]="settingsIcon" />
                                    Settings
                                    <ui-dropdown-menu-shortcut>⌘S</ui-dropdown-menu-shortcut>
                                </ui-dropdown-menu-item>
                                <ui-dropdown-menu-item disabled>
                                    API unavailable
                                </ui-dropdown-menu-item>
                            </ui-dropdown-menu-group>
                            <ui-dropdown-menu-separator />
                            <ui-dropdown-menu-item
                                variant="destructive"
                                (selected)="record('Delete selected')"
                            >
                                <ui-icon [icon]="deleteIcon" />
                                Delete account
                            </ui-dropdown-menu-item>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu>
                </section>
                <section data-example="menu-checkbox" class="space-y-3">
                    <h3 class="text-sm font-medium">Independent selection</h3>
                    <ui-dropdown-menu>
                        <button uiButton variant="outline" uiDropdownMenuTrigger>
                            Panel visibility
                        </button>
                        <ui-dropdown-menu-content class="w-56">
                            <ui-dropdown-menu-label>Display</ui-dropdown-menu-label>
                            <ui-dropdown-menu-checkbox-item [(checked)]="toolbar">
                                Toolbar
                            </ui-dropdown-menu-checkbox-item>
                            <ui-dropdown-menu-checkbox-item [(checked)]="sidebar">
                                Sidebar
                            </ui-dropdown-menu-checkbox-item>
                            <ui-dropdown-menu-checkbox-item
                                [indeterminate]="mixed()"
                                (checkedChange)="mixed.set(false)"
                            >
                                All sections
                            </ui-dropdown-menu-checkbox-item>
                            <ui-dropdown-menu-separator />
                            <ui-dropdown-menu-checkbox-item
                                [closeOnClick]="true"
                                (checkedChange)="record('Menu closed after selection')"
                            >
                                Select and close
                            </ui-dropdown-menu-checkbox-item>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu>
                </section>
                <section data-example="menu-radio" class="space-y-3">
                    <h3 class="text-sm font-medium">Single option</h3>
                    <ui-dropdown-menu>
                        <button uiButton variant="outline" uiDropdownMenuTrigger>
                            Panel placement
                        </button>
                        <ui-dropdown-menu-content class="w-48">
                            <ui-dropdown-menu-label>Placement</ui-dropdown-menu-label>
                            <ui-dropdown-menu-radio-group [(value)]="position">
                                @for (value of positions; track value) {
                                    <ui-dropdown-menu-radio-item [value]="value">
                                        {{ value }}
                                    </ui-dropdown-menu-radio-item>
                                }
                            </ui-dropdown-menu-radio-group>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu>
                </section>
                <section data-example="menu-nested" class="space-y-3">
                    <h3 class="text-sm font-medium">Three menu levels</h3>
                    <ui-dropdown-menu>
                        <button uiButton variant="outline" uiDropdownMenuTrigger>Export</button>
                        <ui-dropdown-menu-content class="w-52">
                            <ui-dropdown-menu-label inset>Document format</ui-dropdown-menu-label>
                            <ui-dropdown-menu-item (selected)="record('Export PDF')">
                                <ui-icon [icon]="exportIcon" />
                                PDF
                            </ui-dropdown-menu-item>
                            <ui-dropdown-menu-sub>
                                <ui-dropdown-menu-sub-trigger inset>
                                    Tables
                                </ui-dropdown-menu-sub-trigger>
                                <ui-dropdown-menu-sub-content class="w-44">
                                    <ui-dropdown-menu-item (selected)="record('Export CSV')">
                                        CSV
                                    </ui-dropdown-menu-item>
                                    <ui-dropdown-menu-sub>
                                        <ui-dropdown-menu-sub-trigger>
                                            Additional options
                                        </ui-dropdown-menu-sub-trigger>
                                        <ui-dropdown-menu-sub-content class="w-40">
                                            <ui-dropdown-menu-item
                                                (selected)="record('Export JSON')"
                                            >
                                                JSON
                                            </ui-dropdown-menu-item>
                                            <ui-dropdown-menu-item
                                                (selected)="record('Export XML')"
                                            >
                                                XML
                                            </ui-dropdown-menu-item>
                                        </ui-dropdown-menu-sub-content>
                                    </ui-dropdown-menu-sub>
                                </ui-dropdown-menu-sub-content>
                            </ui-dropdown-menu-sub>
                            <ui-dropdown-menu-item inset (selected)="record('Copy link')">
                                Copy link
                            </ui-dropdown-menu-item>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu>
                </section>
                <section data-example="menu-long" class="space-y-3">
                    <h3 class="text-sm font-medium">Long lists and typeahead</h3>
                    <ui-dropdown-menu>
                        <button uiButton variant="outline" uiDropdownMenuTrigger>
                            Choose a section
                        </button>
                        <ui-dropdown-menu-content class="w-56">
                            @for (item of sections; track item) {
                                <ui-dropdown-menu-item (selected)="record(item)">
                                    {{ item }}
                                </ui-dropdown-menu-item>
                            }
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu>
                </section>
                <section data-example="menu-multiple" class="space-y-3">
                    <h3 class="text-sm font-medium">Multiple triggers</h3>
                    <ui-dropdown-menu [modal]="false">
                        <div class="flex flex-wrap gap-2">
                            <button uiButton variant="outline" uiDropdownMenuTrigger>
                                First button
                            </button>
                            <button uiButton variant="outline" uiDropdownMenuTrigger>
                                Second button
                            </button>
                        </div>
                        <ui-dropdown-menu-content>
                            <ui-dropdown-menu-item (selected)="record('Shared action')">
                                Shared action
                            </ui-dropdown-menu-item>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu>
                </section>
                <section data-example="menu-rtl" dir="rtl" class="space-y-3">
                    <h3 class="text-sm font-medium">RTL direction</h3>
                    <ui-dropdown-menu>
                        <button uiButton variant="outline" uiDropdownMenuTrigger>RTL menu</button>
                        <ui-dropdown-menu-content class="w-48">
                            <ui-dropdown-menu-item>
                                Profile
                                <ui-dropdown-menu-shortcut>⌘P</ui-dropdown-menu-shortcut>
                            </ui-dropdown-menu-item>
                            <ui-dropdown-menu-sub>
                                <ui-dropdown-menu-sub-trigger>
                                    Additional options
                                </ui-dropdown-menu-sub-trigger>
                                <ui-dropdown-menu-sub-content>
                                    <ui-dropdown-menu-item>Settings</ui-dropdown-menu-item>
                                </ui-dropdown-menu-sub-content>
                            </ui-dropdown-menu-sub>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu>
                </section>
                <section data-example="menu-dialog" class="space-y-3">
                    <h3 class="text-sm font-medium">Menu inside a dialog</h3>
                    <ui-dialog>
                        <button uiButton variant="outline" uiDialogTrigger>
                            Dialog with a menu
                        </button>
                        <ui-dialog-content>
                            <ui-dialog-title>Document settings</ui-dialog-title>
                            <ui-dialog-description>
                                Escape closes the nested menu first.
                            </ui-dialog-description>
                            <ui-dropdown-menu>
                                <button uiButton variant="outline" uiDropdownMenuTrigger>
                                    Document actions
                                </button>
                                <ui-dropdown-menu-content>
                                    <ui-dropdown-menu-item (selected)="record('Document saved')">
                                        Save
                                    </ui-dropdown-menu-item>
                                    <ui-dropdown-menu-item>Duplicate</ui-dropdown-menu-item>
                                </ui-dropdown-menu-content>
                            </ui-dropdown-menu>
                        </ui-dialog-content>
                    </ui-dialog>
                </section>
            </div>
            <section data-example="menu-sides" class="space-y-3">
                <h3 class="text-sm font-medium">Placement sides</h3>
                <div class="flex flex-wrap gap-2">
                    @for (side of sides; track side) {
                        <ui-dropdown-menu>
                            <button uiButton variant="outline" uiDropdownMenuTrigger>
                                {{ side }}
                            </button>
                            <ui-dropdown-menu-content [side]="side">
                                <ui-dropdown-menu-item>{{ side }}</ui-dropdown-menu-item>
                                <ui-dropdown-menu-item>Second item</ui-dropdown-menu-item>
                            </ui-dropdown-menu-content>
                        </ui-dropdown-menu>
                    }
                </div>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DropdownMenuExamplesComponent {
    readonly dark = signal(false);
    readonly status = signal('');
    readonly toolbar = signal(true);
    readonly sidebar = signal(false);
    readonly mixed = signal(true);
    readonly position = signal<string | null>('Bottom');
    protected readonly positions = ['Top', 'Bottom', 'Right'];
    protected readonly sides: readonly UiDropdownMenuSide[] = [
        'top',
        'bottom',
        'left',
        'right',
        'inline-start',
        'inline-end',
    ];
    protected readonly sections = [
        'Analytics',
        'Balance',
        'Documents',
        'Requests',
        'Customers',
        'Settings',
        'Reports',
        'Users',
        'Projects',
        'Payment details',
        'Events',
        'Plans',
        'Notifications',
        'Files',
        'Templates',
        ...Array.from({ length: 20 }, (_, index) => `Archive ${index + 1}`),
    ];
    protected readonly userIcon = User;
    protected readonly settingsIcon = Settings;
    protected readonly cardIcon = CreditCard;
    protected readonly deleteIcon = Trash;
    protected readonly exportIcon = FileOutput;

    /**
     * Reports the selected action in the examples' accessible status region.
     */
    protected record(message: string): void {
        this.status.set(message);
    }
}
