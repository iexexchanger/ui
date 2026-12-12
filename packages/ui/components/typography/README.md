# Typography

Styles for rich HTML content based on [shadcn Typeset](https://ui.shadcn.com/docs/typeset). Typography covers headings, paragraphs, lists, quotes, links, tables, code, images, and native disclosure elements. The former shadcn Typography documentation URL redirects to Typeset. Standard Tailwind utilities still cover the earlier examples of individual text styles.

Use Typography for articles, help pages, descriptions, and messages that need consistent styles across nested HTML. Field labels, buttons, and other UI components' headings keep their own styles. A single paragraph with its own classes rarely needs a container.

## Setup

```ts
import { UiTypographyComponent } from '@ui/components/typography';
import type { UiTypographyPreset } from '@ui/components/typography';
```

Add `UiTypographyComponent` to the consuming component's `imports`. The component registers its styles automatically, so you can skip a separate global import.

```html
<article uiTypography>
    <h1>Article title</h1>
    <p>Introduction with <strong>an important detail</strong>.</p>
    <h2>Details</h2>
    <ul>
        <li>First item.</li>
        <li>Second item.</li>
    </ul>
</article>
```

The `uiTypography` attribute preserves the native element. Alternatively, `<ui-typography>…</ui-typography>` creates a block container without an extra nested wrapper. The component adds no roles or tab stops.

## Presets and customization

| `preset` | Font size on wide screens | Line height | Block spacing |
| --- | --- | --- | --- |
| `default` | Inherited, `1em` | `1.75` | `1.25em` |
| `compact` | `0.875rem` | `1.6` | `1em` |
| `reading` | `1.125rem` | `1.85` | `1.5em` |

```html
<article uiTypography preset="reading" class="max-w-prose">
    <h1>Reading material</h1>
    <p>Article text.</p>
</article>

<div uiTypography preset="compact">
    <p>Short message.</p>
</div>
```

As in Typeset, screens narrower than `48rem` get a `12.5%` larger font. Print uses the base size. Set your own maximum width with a utility such as `max-w-prose`. The iEX UI theme supplies colors, corner radii, and fonts without extra font dependencies.

Three primary variables control the whole document. Override them with standard Angular bindings.

```html
<article
    uiTypography
    [style.--typeset-size]="'1rem'"
    [style.--typeset-leading]="'1.8'"
    [style.--typeset-flow]="'1.5em'"
>
    <p>Custom spacing.</p>
</article>
```

Set font families with `--typeset-font-body`, `--typeset-font-heading`, and `--typeset-font-mono`. Tailwind classes can override individual elements because the styles live in the `components` layer and element selectors use `:where()`.

```html
<div uiTypography>
    <p class="text-xl text-muted-foreground">Introductory text — Lead</p>
    <p class="text-lg font-semibold">Emphasis — Large</p>
    <p><small class="text-sm leading-none font-medium">Caption — Small</small></p>
    <p class="text-sm text-muted-foreground">Supplementary text — Muted</p>
</div>
```

## HTML and Markdown

```html
<article uiTypography [innerHTML]="articleHtml()"></article>
```

Typography styles rendered HTML. Use your application's Markdown renderer to convert Markdown. Angular's standard sanitization for `[innerHTML]` stays in place. The component never calls `bypassSecurityTrustHtml` or modifies the DOM directly.

Content in an Angular template supports nested components and bindings. As usual in Angular, a string passed to `innerHTML` is rendered as HTML without compiling Angular components.

## Excluding embedded UI

```html
<article uiTypography>
    <p>Formatted text.</p>
    <div data-not-typeset>
        <ui-card>Independent controls</ui-card>
    </div>
</article>
```

`not-typeset` and `data-not-typeset` exclude an element and its entire subtree from typography rules, including any nested `uiTypography`. Normal CSS inheritance still applies. Give embedded widgets their own size and color. Keep the Typeset container around document content and leave full-page form layouts outside it.

## Tables and long lines

A standard table fills the container, wraps long values, and keeps `display: table`. For a wide table that needs horizontal scrolling, add a wrapper.

```html
<div uiTypography>
    <div class="typeset-scroll" tabindex="0" role="region" aria-label="Compare options">
        <table>
            <thead>
                <tr><th scope="col">Option</th><th scope="col">Description</th></tr>
            </thead>
            <tbody>
                <tr><th scope="row">Default</th><td>Detailed description</td></tr>
            </tbody>
        </table>
    </div>
</div>
```

The wrapper owns scrolling. `tabindex="0"` makes the region keyboard-scrollable, and `aria-label` describes its purpose. Each `pre` block scrolls independently. For wide code blocks, consider adding `tabindex="0"` and a label as well.

## Layout stability and performance

Spacing applies before each new block, independently of the last element. Appending a paragraph or table row leaves the styles of existing blocks intact. Editing text can still change its height. Account for prepended content and image resizing in your application layout.

The component uses `OnPush` and one typed signal input. It needs no timers, DOM observers, scroll handlers, or subscriptions. CSS supplies the styles during SSR without post-hydration measurements. Logical spacing supports RTL. Dedicated rules handle print and system contrast settings.

## Using the styles without the Angular component

Text rules live in `typography.component.css` and styles for composite content in `typography-content.css`. Splitting the files keeps each stylesheet within Angular's size limits and makes the source easier to read. You can import both files after Tailwind and use them directly.

```css
@import "tailwindcss";
@import "./components/typography/typography.component.css";
@import "./components/typography/typography-content.css";
```

```html
<article class="typeset" data-preset="reading">
    <h1>Title</h1>
    <p>Content.</p>
</article>
```

For ordinary markup, choose either the component or the global CSS. When migrating, replace the container styles with `uiTypography` and keep the editor's classes. Check that legacy container rules do not override the typography.

Try the examples at `/foundations#typography-examples`. See `LICENSE.upstream.md` for the original style license.
