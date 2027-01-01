# Tabs

Switch between related panels of content.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add tabs` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add tabs` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add tabs` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add tabs` | `bun install` |

Import from `@ui/components/tabs`.

## Anatomy

- `ui-tabs, [uiTabs]` → [`UiTabsComponent`](../../packages/ui/components/tabs/tabs.component.ts)
- `ui-tabs-list, [uiTabsList]` → [`UiTabsListComponent`](../../packages/ui/components/tabs/tabs-list.component.ts)
- `button[uiTabsTrigger], a[uiTabsTrigger]` → [`UiTabsTriggerComponent`](../../packages/ui/components/tabs/tabs-trigger.component.ts)
- `ui-tabs-content, [uiTabsContent]` → [`UiTabsContentComponent`](../../packages/ui/components/tabs/tabs-content.component.ts)

## API

### UiTabsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| compactMode | input | import("@angular/core").InputSignal&lt;"auto" \| "scroll" \| "select"&gt; | Choose a native picker for constrained horizontal tabs, or preserve a scrollable list. |
| compactLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name of the compact picker. |
| value | input | import("@angular/core").InputSignal&lt;UiTabsValue \| undefined&gt; |  |
| defaultValue | input | import("@angular/core").InputSignal&lt;UiTabsValue \| undefined&gt; |  |
| orientation | input | import("@angular/core").InputSignal&lt;UiTabsOrientation&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| animated | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| valueChange | output | import("@angular/core").OutputEmitterRef&lt;UiTabsValue&gt; |  |
| valueChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiTabsChangeEvent&gt; |  |

### UiTabsListComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiTabsListVariant&gt; |  |
| activateOnFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| loopFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| fullWidth | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| justify | input | import("@angular/core").InputSignal&lt;UiTabsListJustify&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiTabsTriggerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string \| number&gt; |  |
| id | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| align | input | import("@angular/core").InputSignal&lt;UiTabsTriggerAlign \| undefined&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiTabsContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string \| number&gt; |  |
| id | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| keepMounted | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| tabIndex | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Enter`, `Home`, `Space`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/tabs-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="grid min-w-0 gap-8 rounded-lg bg-background text-foreground lg:grid-cols-2"
    [class.dark]="dark()"
    [style.color-scheme]="dark() ? 'dark' : 'light'"
>
    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Tabs with cards</h3>
        <ui-tabs defaultValue="overview" class="w-full max-w-md" data-example="tabs-default">
            <div class="-mx-1 -my-1 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
                <ui-tabs-list aria-label="Project sections" class="max-w-none">
                    <button uiTabsTrigger value="overview">Overview</button>
                    <button uiTabsTrigger value="analytics">Analytics</button>
                    <button uiTabsTrigger value="reports">Reports</button>
                    <button uiTabsTrigger value="settings">Settings</button>
                </ui-tabs-list>
            </div>
            @for (panel of panels; track panel.value) {
                <ui-tabs-content [value]="panel.value">
                    <ui-card>
                        <ui-card-header>
                            <h4 uiCardTitle>{{ panel.title }}</h4>
                            <ui-card-description>
                                {{ panel.description }}
                            </ui-card-description>
                        </ui-card-header>
                        <ui-card-content>{{ panel.content }}</ui-card-content>
                    </ui-card>
                </ui-tabs-content>
            }
        </ui-tabs>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Line</h3>
        <ui-tabs defaultValue="overview" class="w-full max-w-md" data-example="tabs-line">
            <ui-tabs-list variant="line" aria-label="Statistics">
                <button uiTabsTrigger value="overview">Overview</button>
                <button uiTabsTrigger value="analytics">Analytics</button>
                <button uiTabsTrigger value="reports">Reports</button>
            </ui-tabs-list>
            <ui-tabs-content value="overview" class="pt-3 text-muted-foreground">
                Key project metrics.
            </ui-tabs-content>
            <ui-tabs-content value="analytics" class="pt-3 text-muted-foreground">
                Activity over the past week.
            </ui-tabs-content>
            <ui-tabs-content value="reports" class="pt-3 text-muted-foreground">
                Recent reports.
            </ui-tabs-content>
        </ui-tabs>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Vertical tabs</h3>
        <ui-tabs defaultValue="account" orientation="vertical" data-example="tabs-vertical">
            <ui-tabs-list aria-label="Account settings">
                <button uiTabsTrigger value="account">Profile</button>
                <button uiTabsTrigger value="password">Password</button>
                <button uiTabsTrigger value="alerts">Events</button>
            </ui-tabs-list>
            <ui-tabs-content value="account" class="rounded-lg border p-3">
                Personal profile settings.
            </ui-tabs-content>
            <ui-tabs-content value="password" class="rounded-lg border p-3">
                Security settings.
            </ui-tabs-content>
            <ui-tabs-content value="alerts" class="rounded-lg border p-3">
                Event notifications.
            </ui-tabs-content>
        </ui-tabs>
        <ui-tabs defaultValue="account" orientation="vertical" data-example="tabs-vertical-line">
            <ui-tabs-list variant="line" aria-label="Line-style settings">
                <button uiTabsTrigger value="account">Profile</button>
                <button uiTabsTrigger value="password">Password</button>
            </ui-tabs-list>
            <ui-tabs-content value="account" class="ps-3">
                Vertical indicator for the active tab.
            </ui-tabs-content>
            <ui-tabs-content value="password" class="ps-3">Change your password.</ui-tabs-content>
        </ui-tabs>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Icons and disabled states</h3>
        <ui-tabs defaultValue="preview" data-example="tabs-icons">
            <ui-tabs-list aria-label="Preview mode">
                <button uiTabsTrigger value="preview">
                    <ui-icon [icon]="previewIcon" data-icon="inline-start" aria-hidden="true" />
                    Preview
                </button>
                <button uiTabsTrigger value="code">
                    <ui-icon [icon]="codeIcon" data-icon="inline-start" aria-hidden="true" />
                    Code
                </button>
                <button uiTabsTrigger value="locked" disabled>Archive</button>
            </ui-tabs-list>
            <ui-tabs-content value="preview" class="text-muted-foreground">
                Compact Lucide icons.
            </ui-tabs-content>
            <ui-tabs-content value="code">
                <code class="rounded bg-muted px-2 py-1 text-xs">uiTabsTrigger</code>
            </ui-tabs-content>
        </ui-tabs>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Activate on focus</h3>
        <p class="text-xs text-muted-foreground">
            Arrow keys activate the panel immediately. In other examples, confirm with Enter or
            Space.
        </p>
        <ui-tabs defaultValue="first" data-example="tabs-automatic">
            <ui-tabs-list activateOnFocus [loopFocus]="false" aria-label="Automatic activation">
                <button uiTabsTrigger value="first">First</button>
                <button uiTabsTrigger value="second">Second</button>
                <button uiTabsTrigger value="third">Third</button>
            </ui-tabs-list>
            <ui-tabs-content value="first">First panel.</ui-tabs-content>
            <ui-tabs-content value="second">Second panel.</ui-tabs-content>
            <ui-tabs-content value="third">Third panel.</ui-tabs-content>
        </ui-tabs>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Preserving content</h3>
        <ui-tabs [(value)]="selected" data-example="tabs-preserved">
            <ui-tabs-list aria-label="Profile settings">
                <button uiTabsTrigger value="profile">Profile</button>
                <button uiTabsTrigger value="help">Tooltip</button>
            </ui-tabs-list>
            <ui-tabs-content value="profile" keepMounted>
                <ng-template>
                    <div class="grid gap-2 pt-2">
                        <label uiLabel for="tabs-name">Name</label>
                        <input uiInput id="tabs-name" value="Alex" autocomplete="off" />
                    </div>
                </ng-template>
            </ui-tabs-content>
            <ui-tabs-content value="help">
                Your name is preserved when you switch back.
            </ui-tabs-content>
        </ui-tabs>
        <button
            uiButton
            variant="outline"
            size="sm"
            class="w-fit"
            (click)="selected.set('profile')"
        >
            Open profile
        </button>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">RTL direction</h3>
        <ui-tabs defaultValue="overview" dir="rtl" lang="ar" data-example="tabs-rtl">
            <ui-tabs-list variant="line" aria-label="أقسام المشروع">
                <button uiTabsTrigger value="overview">نظرة عامة</button>
                <button uiTabsTrigger value="reports">التقارير</button>
                <button uiTabsTrigger value="settings">الإعدادات</button>
            </ui-tabs-list>
            <ui-tabs-content value="overview" class="pt-3">
                عرض النشاط والمشاريع الأخيرة.
            </ui-tabs-content>
            <ui-tabs-content value="reports" class="pt-3">
                التقارير الأسبوعية للفريق.
            </ui-tabs-content>
            <ui-tabs-content value="settings" class="pt-3">إدارة مساحة العمل.</ui-tabs-content>
        </ui-tabs>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Nested tabs</h3>
        <ui-tabs defaultValue="project" data-example="tabs-nested">
            <ui-tabs-list aria-label="Workspace">
                <button uiTabsTrigger value="project">Project</button>
                <button uiTabsTrigger value="team">Team</button>
            </ui-tabs-list>
            <ui-tabs-content value="project">
                <ui-tabs defaultValue="project" class="pt-2">
                    <ui-tabs-list variant="line" aria-label="Project details">
                        <button uiTabsTrigger value="project">Tasks</button>
                        <button uiTabsTrigger value="files">Files</button>
                    </ui-tabs-list>
                    <ui-tabs-content value="project" class="pt-3">
                        Three tasks in progress.
                    </ui-tabs-content>
                    <ui-tabs-content value="files" class="pt-3">All project files.</ui-tabs-content>
                </ui-tabs>
            </ui-tabs-content>
            <ui-tabs-content value="team">Workspace members.</ui-tabs-content>
        </ui-tabs>
    </section>
</div>
<div class="mt-4 flex flex-wrap gap-2">
    <button
        uiButton
        variant="outline"
        size="sm"
        [attr.aria-pressed]="dark()"
        (click)="dark.set(!dark())"
    >
        Dark Tabs theme
    </button>
</div>
```
