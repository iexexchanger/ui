import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { UiIconComponent } from '@ui/utils';
import {
    Archive,
    ChevronRight,
    Columns3,
    Command,
    FileText,
    FolderClosed,
    Inbox,
    LayoutGrid,
    Settings,
} from '@lucide/icons';
import { UiNativeSelectDirective } from '@ui/components/native-select';
import {
    UiSidebarComponent,
    UiSidebarContentDirective,
    UiSidebarFooterDirective,
    UiSidebarGroupDirective,
    UiSidebarGroupLabelDirective,
    UiSidebarHeaderDirective,
    UiSidebarIconDirective,
    UiSidebarInputDirective,
    UiSidebarInsetDirective,
    UiSidebarLinkComponent,
    UiSidebarMenuBadgeDirective,
    UiSidebarMenuDirective,
    UiSidebarMenuItemDirective,
    UiSidebarMenuSubDirective,
    UiSidebarMenuSubItemDirective,
    UiSidebarProviderComponent,
    UiSidebarRailDirective,
    UiSidebarSeparatorDirective,
    UiSidebarTriggerDirective,
} from '@ui/components/sidebar';
import type { UiSidebarCollapsible, UiSidebarSide, UiSidebarVariant } from '@ui/components/sidebar';
import { UiIdGenerator } from '@ui/utils/id-generator';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Maps native selects to the supported Sidebar modes. The demo provider passes the width to its
 * panel in CSS units.
 */
interface SidebarSettings {
    variant: UiSidebarVariant;
    collapse: UiSidebarCollapsible;
    side: UiSidebarSide;
    width: string;
}

/**
 * Shows a project with a filter, nested navigation, and an external toggle. Settings affect
 * only the local sidebar and its compact preview, leaving the documentation sidebar unchanged.
 */
@Component({
    selector: 'iex-sidebar-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiIconComponent,
        FormField,
        UiNativeSelectDirective,
        UiSidebarProviderComponent,
        UiSidebarComponent,
        UiSidebarTriggerDirective,
        UiSidebarRailDirective,
        UiSidebarInsetDirective,
        UiSidebarHeaderDirective,
        UiSidebarFooterDirective,
        UiSidebarInputDirective,
        UiSidebarSeparatorDirective,
        UiSidebarContentDirective,
        UiSidebarGroupDirective,
        UiSidebarGroupLabelDirective,
        UiSidebarMenuDirective,
        UiSidebarMenuItemDirective,
        UiSidebarLinkComponent,
        UiSidebarIconDirective,
        UiSidebarMenuBadgeDirective,
        UiSidebarMenuSubDirective,
        UiSidebarMenuSubItemDirective,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            class="example-card-host--wide"
            title="Sidebar"
            description="Search nested workspace links, collapse the sidebar to icons, or open it as a mobile sheet."
            packageName="@ui/components/sidebar"
        >
            <div class="sidebar-demo grid min-w-0 gap-4">
                <div class="sidebar-settings grid grid-cols-2 gap-3 text-xs font-medium">
                    <label class="grid min-w-0 gap-1.5">
                        Variant
                        <select uiNativeSelect uiSize="sm" [formField]="fields.variant">
                            <option value="sidebar">Sidebar</option>
                            <option value="floating">Floating</option>
                            <option value="inset">Inset</option>
                        </select>
                    </label>
                    <label class="grid min-w-0 gap-1.5">
                        Collapse
                        <select uiNativeSelect uiSize="sm" [formField]="fields.collapse">
                            <option value="icon">Icon</option>
                            <option value="offcanvas">Offcanvas</option>
                            <option value="none">None</option>
                        </select>
                    </label>
                    <label class="grid min-w-0 gap-1.5">
                        Side
                        <select uiNativeSelect uiSize="sm" [formField]="fields.side">
                            <option value="start">Start</option>
                            <option value="end">End</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                        </select>
                    </label>
                    <label class="grid min-w-0 gap-1.5">
                        Width
                        <select uiNativeSelect uiSize="sm" [formField]="fields.width">
                            <option value="12rem">&lrm;12 rem</option>
                            <option value="14rem">&lrm;14 rem</option>
                            <option value="16rem">&lrm;16 rem</option>
                        </select>
                    </label>
                </div>
                <ui-sidebar-provider
                    class="h-[28rem] overflow-hidden rounded-xl border bg-muted/40 text-sm"
                    [style.--sidebar-width]="settings().width"
                    [attr.data-fixed]="settings().collapse === 'none' ? '' : null"
                >
                    <ui-sidebar
                        #sidebar
                        ariaLabel="Workspace sections"
                        openLabel="Open workspace"
                        expandLabel="Expand workspace"
                        collapseLabel="Collapse workspace"
                        breakpointSource="container"
                        [breakpoint]="480"
                        [variant]="settings().variant"
                        [collapsible]="settings().collapse"
                        [side]="settings().side"
                        [showTrigger]="false"
                        [(collapsed)]="collapsed"
                    >
                        <div uiSidebarHeader>
                            <div
                                class="flex min-w-0 items-center gap-2 py-1 group-data-[collapsible=icon]/sidebar:justify-center"
                            >
                                <span
                                    class="grid size-8 shrink-0 place-items-center rounded-lg bg-foreground text-background"
                                >
                                    <ui-icon [icon]="icons.brand" />
                                </span>
                                @if (!sidebar.compact()) {
                                    <span class="truncate font-semibold">Studio</span>
                                }
                            </div>
                            <input
                                #search
                                uiSidebarInput
                                type="search"
                                aria-label="Filter workspace"
                                placeholder="Find a section"
                                [value]="filter()"
                                (input)="filter.set(search.value)"
                            />
                        </div>
                        <hr uiSidebarSeparator />
                        <div uiSidebarContent>
                            <section uiSidebarGroup aria-label="Workspace">
                                <h3 uiSidebarGroupLabel>Workspace</h3>
                                <ul uiSidebarMenu>
                                    @for (section of filteredSections(); track section.label) {
                                        <li uiSidebarMenuItem>
                                            <button
                                                uiSidebarMenuButton
                                                [tooltip]="section.label"
                                                [active]="selected() === section.label"
                                                (click)="select(section.label)"
                                            >
                                                <ui-icon uiSidebarIcon [icon]="section.icon" />
                                                {{ section.label }}
                                            </button>
                                            @if (section.label === 'Inbox') {
                                                <span uiSidebarMenuBadge>3</span>
                                            }
                                        </li>
                                    }
                                    @if (filteredProjects().length) {
                                        <li uiSidebarMenuItem>
                                            <button
                                                uiSidebarMenuButton
                                                tooltip="Projects"
                                                [attr.aria-controls]="projectsId"
                                                [attr.aria-expanded]="
                                                    projectsOpen() && !sidebar.compact()
                                                "
                                                (click)="toggleProjects(sidebar.compact())"
                                            >
                                                <ui-icon uiSidebarIcon [icon]="icons.projects" />
                                                Projects
                                                <ui-icon
                                                    [icon]="icons.chevron"
                                                    class="ms-2 inline-block text-[0.65rem]"
                                                    [class.rotate-90]="projectsOpen()"
                                                />
                                            </button>
                                            <ul
                                                uiSidebarMenuSub
                                                [id]="projectsId"
                                                [hidden]="!projectsOpen()"
                                            >
                                                @for (
                                                    project of filteredProjects();
                                                    track project
                                                ) {
                                                    <li uiSidebarMenuSubItem>
                                                        <button
                                                            uiSidebarMenuSubButton
                                                            [active]="selected() === project"
                                                            (click)="select(project)"
                                                        >
                                                            {{ project }}
                                                        </button>
                                                    </li>
                                                }
                                            </ul>
                                        </li>
                                    }
                                </ul>
                                @if (!filteredSections().length && !filteredProjects().length) {
                                    <p
                                        role="status"
                                        class="px-2 py-1 text-xs text-muted-foreground"
                                    >
                                        No sections found.
                                    </p>
                                }
                            </section>
                        </div>
                        <div uiSidebarFooter>
                            <button
                                uiSidebarMenuButton
                                tooltip="Settings"
                                [active]="selected() === 'Settings'"
                                (click)="select('Settings')"
                            >
                                <ui-icon uiSidebarIcon [icon]="icons.settings" />
                                Settings
                            </button>
                        </div>
                        <button uiSidebarRail></button>
                    </ui-sidebar>
                    <section uiSidebarInset aria-label="Selected section">
                        <div class="flex h-14 shrink-0 items-center gap-2 border-b px-3">
                            <button
                                uiSidebarTrigger
                                class="inline-flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <ui-icon [icon]="icons.toggle" />
                            </button>
                            <span class="truncate text-muted-foreground">Workspace</span>
                            @if (!sidebar.mobile() && sidebar.canToggle()) {
                                <kbd
                                    class="ms-auto shrink-0 rounded border px-1.5 py-0.5 text-xs text-muted-foreground"
                                    dir="ltr"
                                >
                                    Ctrl B
                                </kbd>
                            }
                        </div>
                        <div class="min-h-0 min-w-0 overflow-auto p-4">
                            <h3 class="text-lg font-semibold tracking-tight" aria-live="polite">
                                {{ selected() }}
                            </h3>
                            <p class="mt-1 text-xs text-muted-foreground">Recent documents</p>
                            <ul class="mt-4 grid min-w-0 gap-2">
                                @for (document of documents[selected()]; track $index) {
                                    <li
                                        class="flex min-w-0 items-center gap-3 rounded-lg border p-3"
                                    >
                                        <ui-icon
                                            class="text-muted-foreground"
                                            [icon]="icons.file"
                                        />
                                        <span class="min-w-0 wrap-anywhere">{{ document }}</span>
                                    </li>
                                }
                            </ul>
                        </div>
                    </section>
                </ui-sidebar-provider>
            </div>
        </iex-example-card>
    `,
    styles: `
        .sidebar-demo {
            container: sidebar-demo / inline-size;
        }

        @container sidebar-demo (width >= 30rem) {
            .sidebar-settings {
                grid-template-columns: repeat(4, minmax(0, 1fr));
            }
        }

        /* The none variant stays visible. On narrow screens, the main content sits below the
           persistent navigation. */
        @container sidebar-demo (width < 30rem) {
            ui-sidebar-provider[data-fixed] {
                height: auto;
                flex-direction: column;
            }
            ui-sidebar-provider[data-fixed] ui-sidebar {
                --sidebar-width: 100%;
                height: 28rem;
            }
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarDetailedExamplesComponent {
    protected readonly settings = signal<SidebarSettings>({
        variant: 'sidebar',
        collapse: 'icon',
        side: 'start',
        width: '16rem',
    });
    protected readonly fields = form(this.settings);
    protected readonly icons = {
        brand: Command,
        projects: FolderClosed,
        settings: Settings,
        toggle: Columns3,
        file: FileText,
        chevron: ChevronRight,
    };
    protected readonly projectsId = inject(UiIdGenerator).getId('sidebar-projects-');
    protected readonly collapsed = signal(false);
    protected readonly filter = signal('');
    protected readonly projectsOpen = signal(false);
    protected readonly documents = {
        Overview: ['Project brief', 'Team handbook', 'Quarterly plan'],
        Inbox: ['Design feedback', 'Review request', 'Meeting notes'],
        Archive: ['Previous releases', 'Research notes', 'Past proposals'],
        Website: ['Site map', 'Page templates', 'Content guide'],
        'Mobile app': ['User journeys', 'Screen layouts', 'Release checklist'],
        Settings: ['Workspace access', 'Notification rules', 'Account preferences'],
    };
    protected readonly selected = signal<keyof typeof this.documents>('Overview');
    private readonly sections = [
        { label: 'Overview', icon: LayoutGrid },
        { label: 'Inbox', icon: Inbox },
        { label: 'Archive', icon: Archive },
    ] as const;
    private readonly projects = ['Website', 'Mobile app'] as const;
    private readonly query = computed(() => this.filter().trim().toLowerCase());
    protected readonly filteredSections = computed(() =>
        this.sections.filter((section) => section.label.toLowerCase().includes(this.query())),
    );
    protected readonly filteredProjects = computed(() =>
        this.projects.filter((name) => ('projects ' + name.toLowerCase()).includes(this.query())),
    );

    /**
     * Displays the selected section and restores the complete link list so neighboring sections
     * stay visible when the menu reopens.
     * @param section Section with a corresponding set of documents.
     */
    protected select(section: keyof typeof this.documents): void {
        this.selected.set(section);
        this.filter.set('');
    }

    /**
     * In icon mode, restore full width first so child links become visible and keyboard
     * accessible.
     * @param compact Whether the folder showed only its icon when clicked.
     */
    protected toggleProjects(compact: boolean): void {
        if (compact) this.collapsed.set(false);
        this.projectsOpen.update((open) => compact || !open);
    }
}
