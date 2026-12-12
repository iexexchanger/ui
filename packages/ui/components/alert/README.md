# Alert

Use this inline notice to draw attention to a change or problem. It follows [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/alert), with styling checked against the Base Nova registry and [source code](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/alert.tsx). The license is included alongside the component.

```html
<ui-alert>
    <ui-icon uiAlertIcon [icon]="infoIcon" />
    <ui-alert-title>Changes saved</ui-alert-title>
    <ui-alert-description>Your settings have been updated.</ui-alert-description>
    <ui-alert-action>
        <button uiButton size="sm" variant="outline">Learn more</button>
    </ui-alert-action>
</ui-alert>
```

`variant="default" | "destructive"` sets the text color. Both variants use the Card surface. The existing `soft` option adds a subtle background to destructive alerts. Pass color utilities through `class` for warnings or success messages.

The optional icon slot accepts a direct SVG child, `ui-icon`, or `uiAlertIcon`. The slot is 16 px wide, with a 14 px optical size for Font Awesome. Title, Description, and Action are optional. With one text section, the text, icon, and action share a single vertically centered row. With both sections, the icon aligns with the first line of the title.

The action gets a column sized to its content. At viewport widths up to 480 px, it moves below multiline text. A short notice and its close button stay on one line. Long words wrap, and the layout supports RTL. This responsive behavior extends the fixed action spacing in the upstream layout.

The default is `role="alert"`. Use `role="status"` for routine updates and supply an accessible name when using `role="region"`. Links and buttons retain their native behavior. To dismiss a notice, control its visibility with `@if` and a button event. Alert keeps no internal dismissal state.

See the examples at `/foundations#alert-examples`.
