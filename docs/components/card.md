# Card

Group a heading, content, and actions in a card.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add card` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add card` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add card` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add card` | `bun install` |

Import from `@ui/components/card`.

## Anatomy

- `ui-card, [uiCard]` → [`UiCardComponent`](../../packages/ui/components/card/card.component.ts)
- `ui-card-header, [uiCardHeader]` → [`UiCardHeaderComponent`](../../packages/ui/components/card/card-header.component.ts)
- `ui-card-title, [uiCardTitle]` → [`UiCardTitleComponent`](../../packages/ui/components/card/card-title.component.ts)
- `ui-card-description, [uiCardDescription]` → [`UiCardDescriptionComponent`](../../packages/ui/components/card/card-description.component.ts)
- `ui-card-action, [uiCardAction]` → [`UiCardActionComponent`](../../packages/ui/components/card/card-action.component.ts)
- `ui-card-content, [uiCardContent]` → [`UiCardContentComponent`](../../packages/ui/components/card/card-content.component.ts)
- `ui-card-footer, [uiCardFooter]` → [`UiCardFooterComponent`](../../packages/ui/components/card/card-footer.component.ts)

## API

### UiCardComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| size | input | import("@angular/core").InputSignal&lt;UiCardSize&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiCardHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiCardTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiCardDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiCardActionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiCardContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiCardFooterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/card-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="grid min-w-0 gap-8 rounded-lg bg-background text-foreground lg:grid-cols-2"
    [class.dark]="dark()"
    [style.color-scheme]="dark() ? 'dark' : 'light'"
>
    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Card with a form</h3>
        <article uiCard class="w-full max-w-sm" aria-labelledby="card-login-title">
            <ui-card-header>
                <h4 uiCardTitle id="card-login-title">Sign in to your account</h4>
                <ui-card-description>Enter your email and password to sign in.</ui-card-description>
                <ui-card-action>
                    <button
                        uiButton
                        variant="link"
                        size="sm"
                        class="h-auto max-w-24 whitespace-normal"
                        (click)="message.set('Sign-up selected in this demo.')"
                    >
                        Sign up
                    </button>
                </ui-card-action>
            </ui-card-header>
            <ui-card-content>
                <form id="card-login-form" class="grid gap-6" (submit)="submitLogin($event)">
                    <div class="grid gap-2">
                        <label uiLabel for="card-email">Email address</label>
                        <input
                            uiInput
                            id="card-email"
                            type="email"
                            placeholder="name@example.com"
                            autocomplete="email"
                            required
                        />
                    </div>
                    <div class="grid gap-2">
                        <label uiLabel for="card-password">Password</label>
                        <input
                            uiInput
                            id="card-password"
                            type="password"
                            autocomplete="current-password"
                            required
                        />
                    </div>
                </form>
            </ui-card-content>
            <ui-card-footer class="flex-col gap-2">
                <button uiButton type="submit" form="card-login-form" class="w-full">
                    Sign in
                </button>
                <button
                    uiButton
                    variant="outline"
                    class="w-full"
                    type="button"
                    (click)="message.set('Passkey sign-in selected in this demo.')"
                >
                    Continue with a passkey
                </button>
            </ui-card-footer>
        </article>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Compact size</h3>
        <ui-card size="sm" class="w-full max-w-xs">
            <ui-card-header>
                <h4 uiCardTitle>Scheduled reports</h4>
                <ui-card-description>Weekly summaries without manual exports.</ui-card-description>
            </ui-card-header>
            <ui-card-content>
                <ul class="grid gap-2 py-2 text-sm">
                    @for (feature of features; track feature) {
                        <li class="flex gap-2">
                            <span
                                class="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center text-muted-foreground"
                                aria-hidden="true"
                            >
                                <ui-icon
                                    [icon]="chevronIcon"
                                    class="inline-flex text-xs [&_svg]:size-3!"
                                />
                            </span>
                            <span>{{ feature }}</span>
                        </li>
                    }
                </ul>
            </ui-card-content>
            <ui-card-footer class="flex-col gap-2">
                <button
                    uiButton
                    size="sm"
                    class="h-auto min-h-7 w-full whitespace-normal"
                    (click)="message.set('Schedule setup selected.')"
                >
                    Set up a schedule
                </button>
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    class="w-full"
                    (click)="message.set('Report features displayed.')"
                >
                    What’s new
                </button>
            </ui-card-footer>
        </ui-card>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Shared spacing</h3>
        <div class="flex flex-wrap gap-1" role="group" aria-label="Card spacing">
            @for (option of spacingOptions; track option) {
                <button
                    uiButton
                    size="sm"
                    [variant]="spacing() === option ? 'default' : 'outline'"
                    [attr.aria-pressed]="spacing() === option"
                    (click)="spacing.set(option)"
                >
                    {{ option }} px
                </button>
            }
        </div>
        <ui-card
            class="w-full max-w-sm"
            [style.--card-spacing]="spacing() + 'px'"
            data-example="card-spacing"
        >
            <ui-card-header>
                <h4 uiCardTitle>Workspace settings</h4>
                <ui-card-description>
                    One setting controls spacing across all sections.
                </ui-card-description>
            </ui-card-header>
            <ui-card-content>Current spacing: {{ spacing() }} px.</ui-card-content>
            <ui-card-footer>
                <button uiButton variant="outline" (click)="spacing.set(16)">Reset</button>
            </ui-card-footer>
        </ui-card>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Edge-to-edge content</h3>
        <ui-card class="w-full max-w-sm">
            <ui-card-header>
                <h4 uiCardTitle>Terms of use</h4>
                <ui-card-description>Review the terms before confirming.</ui-card-description>
            </ui-card-header>
            <ui-card-content class="-mb-(--card-spacing)">
                <div
                    class="-mx-(--card-spacing) max-h-48 space-y-4 overflow-y-auto border-t bg-muted/50 px-(--card-spacing) py-4 text-sm leading-relaxed"
                    tabindex="0"
                    role="region"
                    aria-label="Terms text"
                >
                    <p>A workspace brings together shared documents, projects and team tools.</p>
                    <p>
                        Check access permissions for uploaded resources and share them only with the
                        right members.
                    </p>
                    <p>
                        Workspace administrators are notified of significant changes to the service.
                    </p>
                    <p>Use strong passwords and follow your organization’s guidelines.</p>
                </div>
            </ui-card-content>
            <ui-card-footer class="flex-wrap justify-end gap-2">
                <button
                    uiButton
                    variant="outline"
                    (click)="message.set('Terms declined in this demo.')"
                >
                    Cancel
                </button>
                <button uiButton (click)="message.set('Terms accepted in this demo.')">
                    Accept
                </button>
            </ui-card-footer>
        </ui-card>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">Image</h3>
        <ui-card class="w-full max-w-sm" data-example="card-image">
            <img
                [src]="coverImage"
                alt="Abstract cover for a design meetup"
                width="640"
                height="360"
                class="aspect-video w-full object-cover"
            />
            <ui-card-header>
                <ui-card-action>
                    <ui-badge variant="secondary">Event</ui-badge>
                </ui-card-action>
                <h4 uiCardTitle>Design systems</h4>
                <ui-card-description>
                    Components, accessibility and interface development.
                </ui-card-description>
            </ui-card-header>
            <ui-card-footer>
                <button
                    uiButton
                    class="w-full"
                    (click)="message.set('Design systems meetup selected.')"
                >
                    Open event
                </button>
            </ui-card-footer>
        </ui-card>
    </section>

    <section class="grid min-w-0 content-start gap-3">
        <h3 class="text-sm font-medium">RTL direction</h3>
        <article uiCard dir="rtl" lang="ar" class="w-full max-w-sm">
            <ui-card-header>
                <h4 uiCardTitle>مساحة العمل</h4>
                <ui-card-description>إدارة إعدادات الفريق والمشاريع.</ui-card-description>
                <ui-card-action><ui-badge variant="outline">جديد</ui-badge></ui-card-action>
            </ui-card-header>
            <ui-card-content>جميع المستندات والمشاريع في مكان واحد.</ui-card-content>
            <ui-card-footer>
                <button uiButton (click)="message.set('RTL settings selected.')">الإعدادات</button>
            </ui-card-footer>
        </article>
    </section>
</div>
<p class="mt-4 text-sm text-muted-foreground" role="status">{{ message() }}</p>
<div class="mt-4 flex flex-wrap gap-2">
    <button
        uiButton
        variant="outline"
        size="sm"
        [attr.aria-pressed]="dark()"
        (click)="dark.set(!dark())"
    >
        Dark Card theme
    </button>
</div>
```
