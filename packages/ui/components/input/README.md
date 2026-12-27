# Input

A native input with shadcn/ui Base styling in the Nova theme. The implementation follows `shadcn-ui/ui@3ba91b1cc83e1bbe4ab35a422ff2a694849c5048` and the Input documentation at https://ui.shadcn.com/docs/components/base/input.

## Native input

```html
<label uiLabel for="email">Email</label>
<input uiInput id="email" type="email" autocomplete="email"
    [formControl]="email" [attr.aria-invalid]="email.invalid && email.touched"
    aria-describedby="email-description" />
<p id="email-description">Email address for notifications.</p>
```

`UiInputDirective` preserves the native `input` type, name, value, constraints, autocomplete, file selection, events, and Angular Forms integration. For file selection, use `type="file"`, `accept`, `multiple`, and the element's own `files` property.

With no theme overrides, the default height is 40 px and the corner radius is `rounded-lg`. The standard size reads `--input-control-height`. The `xs/sm/lg/xl` sizes keep their own scale. The radius resolves from `--field-container-radius`, then the component default. Use the typed `uiSize` input on a native input or `size` on ui-text-input.

| Size | Height | Clear button | Icon |
| --- | --- | --- | --- |
| xs | 28 px | 20 px | 10 px |
| sm | 32 px | 24 px | 10 px |
| default / md | 40 px | 28 px | 12 px |
| lg | 48 px | 32 px | 14 px |
| xl | 56 px | 36 px | 16 px |

```html
<input uiInput uiSize="lg" type="search" aria-label="Search" />
<ui-text-input size="sm" clearable [(value)]="search" />
```

The native `[size]="30"` still sets the width in characters, independently of component sizing. `sm` matches the compact 32 px shadcn Nova input. Regular iEX UI forms default to 40 px. On narrow screens, text is 16 px. On desktop, xs/sm/md use 14 px and lg/xl use 16 px. Input supports focus, error, and disabled states, dark mode, and reduced motion. `readonly` retains focus, selection, and copying.

Indicate an error with native `aria-invalid`, the `[aria-invalid]` binding, or the compatible `[invalid]` input. Choose one source for each ARIA attribute. When using Field, also set `[invalid]` on the wrapper to style the label and description. Your application decides when validation starts. A `required` field can remain unmarked until then.

`invalid=true` temporarily sets `aria-invalid="true"`. When you clear the override, the directive restores the original value only if its last write is still present. Later external changes or removal take precedence, including during SSR. Use `[aria-invalid]` to control repeated writes of the same value explicitly. Identical native writes are indistinguishable without an observer.

Override the height with a class such as `class="h-10"` or the local `--ui-input-height` variable. `--control-height` sizes buttons. Fields use `--input-control-height`. Button Group passes its size explicitly.

## Colors and theme compatibility

`--input` sets the border color and `--input-background` sets the field background in both light and dark modes. Existing themes can keep both variable names. Focus uses `--ring` and errors use `--destructive`. A disabled field dims through `opacity` and keeps its palette.

```css
.customer-form {
    --input: #2563eb;
    --input-background: #eff6ff;
}

.dark .customer-form {
    --input: #60a5fa;
    --input-background: #172554;
}
```

Password Input, Textarea, Select, and Combobox share these tokens. Input Group applies the background to the wrapper and keeps nested fields transparent so add-ons and text share one surface. An explicit `bg-*` class on the field or wrapper overrides the default fill.

## Clearable input

```html
<label uiLabel for="search">Search</label>
<ui-text-input id="search" name="search" type="search" clearable
    [(value)]="search" aria-describedby="search-hint" />
<p id="search-hint">Enter a name.</p>
```

`UiTextInputComponent` uses the same directive. The clear button and icon scale with the field. The standard 28 px button has 6 px of spacing. The xs/sm sizes keep at least 4 px. Clearing restores focus without scrolling. Empty, read-only, and disabled fields omit the button. Logical spacing supports RTL.

`id`, `name`, `aria-label`, `aria-labelledby`, `aria-describedby`, `required`, `autocomplete`, and `inputmode` pass through to the inner input. `uiFormControl` supplies metadata through a typed adapter. Style the wrapper with `class` and the input with `inputClass`. Provide an accessible name with `for/id` or ARIA.

The wrapper supports `[(value)]` and Angular Signal Forms. For classic `FormControl` or `ngModel` bindings, numbers, dates, or files, use native `input[uiInput]`. The wrapper accepts only string input types (`text`, `email`, `password`, `search`, `tel`, and `url`). This prevents assigning a string model to `files`.

On native reset, a standalone Text Input reads the value restored by the browser. With `[formField]`, it reads the final string from Signal Forms instead. The optional Angular `FORM_FIELD` token keeps the directive out of standalone bundles.

## Static styles

For a native input with predefined sizing, import `nativeInputClasses` from `@ui/components/input`. The factory computes classes from `size` and `inheritSize`. This lets the bundler omit Tailwind conflict resolution. Your application manages native properties and accessibility.

```ts
readonly emailClasses = nativeInputClasses({ size: 'lg' });
```

```html
<label for="email">Email</label>
<input id="email" type="email" autocomplete="email" [attr.class]="emailClasses">
```

Use `inputVariants` to merge extra utilities. To manage the `invalid` state, apply `uiInput`.

## Sizing and test coverage

The shared `inputSizeVariants` utility passes size tokens through CSS without measuring the DOM. Input Group accepts `size`. Command Input, Combobox Input, and Password Input accept `size`. Search fields in Select Content and Cascade Select accept `searchSize`. Icons, buttons, and padding use the same scale. An explicit size class overrides it.

See `/forms#input-examples` for forms, errors, files, a grid, Input Group, Button Group, clearing, an extra label, and RTL. Regression tests cover native attributes, both ARIA binding styles, Angular Forms, number and file inputs, focus after clearing, and the form adapter.
