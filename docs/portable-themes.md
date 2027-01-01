# Portable design profiles

Keep `iex-profile.json` as the editable source for both palettes, typography, density and motion. You can [apply a profile](#apply-a-profile) to an Angular app, [extend a brand](#extend-one-brand) in TypeScript or [exchange design tokens](#exchange-design-tokens) with other tools.

## Choose an export

In **Create → Create Project → Theme**, select **Profile** to download the full document. The export panel shows what each format includes.

| Format                                   | Included                                                                                       | How to use it                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Profile / Full profile                   | Both palettes, token references, typography, chart colors, density, motion and editor settings | Keep as the editable source for Theme Builder and the CLI.                             |
| CLI JSON or legacy Theme Builder formats | The original 13 tokens per mode                                                                | Share with an older consumer. Use the profile to preserve additional declarations.     |
| Create CSS                               | Resolved variables and typography                                                              | Apply directly to the application stylesheet. Keep a profile for future edits.         |
| Settings                                 | Create choices and the Create URL                                                              | Reopen the same controls. Custom CSS values and Typeset adjustments require a profile. |
| Design tokens                            | Two typed DTCG groups and a vendor extension                                                   | Exchange colors, dimensions, durations and local aliases with compatible tools.        |

### Edit a saved profile

Paste the document into **Theme Builder** and choose **Apply import**. Open **Design profile** to change control density or reduce motion. Changing one typography setting preserves the other light and dark overrides.

Create, Theme Builder and Typeset share committed settings during navigation. Hover previews stay in the editor. Reloading clears the session. The [task showcase](design-profiles.md) uses sample data and its own logo preview.

A valid Create URL with explicit choices starts a new recipe. **Reset project** clears inherited overrides even if the selectors show the defaults. **Undo** restores the original profile.

## Compare revisions

1. Save a named revision in Theme Builder. The saved profile becomes the comparison baseline.
2. Edit a color or size, or import another profile. Open **Compare with baseline** to inspect the two sets of controls and all token differences. Switch the palette to inspect the other mode.
3. Choose **Compare** next to another revision to change the baseline. **Reset** restores one override. **Restore** replaces the draft in one undoable step.
4. Use **Copy preview link** for a local preview. The fragment contains the entire profile. Anyone who receives the link can read the settings. For a long profile, share the JSON file instead.

Each tab keeps up to 20 named snapshots and each Theme Builder instance keeps up to 50 undo steps. A saved revision has no server-side approval or publication effect. Keep the JSON in the application's own version control for a durable rollback.

Open **State contrast in both palettes** to check focus, selection, destructive actions and status colors. Missing or computed surfaces are marked as requiring explicit values. The suggested swatch previews a black or white replacement. Only **Apply** changes the foreground. Check focus, interaction states and backgrounds in the actual application as well.

## Apply a profile

[Install the CLI locally](installation-and-contracts.md#install-from-npm) and initialize your app once. Save the profile as `themes/iex-profile.json` and run these commands from the application root.

```sh
pnpm exec iex-ui theme import themes/iex-profile.json --dry-run
pnpm exec iex-ui theme import themes/iex-profile.json
```

With npm, replace `pnpm exec iex-ui` with `npm exec -- iex-ui`.

The CLI resolves aliases and writes light and dark declarations inside the [managed theme section](themes-and-blocks.md#apply-a-theme). Keep the original JSON to retain the editor settings and alias graph.

Apply the `dark` class to the document root for dark mode. The generated CSS excludes this root from light-only overrides, preserving dark foundation values. Starter ZIPs include the Geist families used by either palette. In an existing application, supply the font files referenced by the stylesheet.

## Extend one brand

For custom theme tools, install the standalone schema package in your tooling project. The [CLI](installation-and-contracts.md#choose-a-package) already includes the validators it uses to install components.

```sh
npm install --save-dev @iexexchanger/ui-schema
```

With pnpm, use `pnpm add -D @iexexchanger/ui-schema`.

The schema package accepts a version 1 palette as a starting point. Migration preserves its values, sets density to `default` and motion to `system`, and starts with an empty editor record. Version 2 requires `light`, `dark`, `density`, `motion` and `editor` alongside the schema version. The [validator](../packages/schema/src/profile.ts) checks the supported properties and units, rejects unknown or circular references, and freezes both palettes.

This example extends Teal with a product color, then changes that color, density and motion for one customer.

```ts
import {
    designProfile,
    extendProfile,
    getTheme,
    serializeThemeSource,
} from '@iexexchanger/ui-schema';

const product = extendProfile(designProfile(getTheme('teal')), {
    light: {
        '--base-brand': '#135b56',
        '--primary': '{base-brand}',
        '--primary-button-bg-color': '{primary}',
    },
});
const customer = extendProfile(product, {
    light: { '--base-brand': '#23528a' },
    density: 'compact',
    motion: 'reduced',
});
const editable = serializeThemeSource(customer, 'json');
const stylesheet = serializeThemeSource(customer, 'css');
```

References resolve in the current mode. Explicit compact or comfortable sizing overrides the corresponding control heights during export and preview. Returning to default reveals the original heights. Reduced motion writes zero durations, including disclosure, dismissal, feedback and view transitions. Child changes leave the parent profile untouched.

## Exchange design tokens

The [exchange adapter](../packages/schema/src/design-tokens.ts) implements a subset of the [DTCG 2025.10 format](https://www.designtokens.org/tr/2025.10/format/). It reads and writes explicit typed tokens in the `light` and `dark` groups. Colors use opaque sRGB, lengths use supported px or rem values, and durations use milliseconds. A reference such as `{light.primary}` stays within its group. Unsupported types and unresolved references fail import. The iEX UI extension is optional. If supplied, its fields must use supported names and values. Explicit nulls are invalid. CSS-only values and editor state travel in `$extensions.com.iexexchanger.ui`. Tools that strip this extension lose those settings. Use the full profile when exact recovery matters.

### Keep extension data through Style Dictionary

A local check with Style Dictionary 5.8.1 and an empty transform list resolved all 31 typed tokens in the test profile, including chained aliases and zero values. The platform token tree omitted the root extension. Keep that extension alongside the input while processing the document. If the output needs editable references as well, retain the original tokens.

```ts
import StyleDictionary from 'style-dictionary';
import { fromDesignTokens, toDesignTokens } from '@iexexchanger/ui-schema';

const input = toDesignTokens(customer);
const dictionary = new StyleDictionary({
    tokens: { ...structuredClone(input) },
    usesDtcg: true,
    platforms: { native: { transforms: [] } },
});
const platform = await dictionary.getPlatformTokens('native');
const resolved = fromDesignTokens({
    ...platform.tokens,
    $extensions: input.$extensions,
});
```

This example assumes Style Dictionary is already part of the application's design tooling. The UI library and CLI have no dependency on it. Only reattach extension data when it belongs to the same document. Keep the original profile as the source of truth for alias edits.
