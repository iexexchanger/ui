// Generated from public provider exports by tools/build-docs.mjs.
export const PROVIDERS = [
    {
        "name": "provideTheme",
        "description": "Registers CDK MediaMatcher, the resolved configuration, and any initial mode. Initializes\nThemeService at startup. Supply your own browser or SSR CookieService if the application needs\npersistence.",
        "signature": "provideTheme(options: ProvideThemeOptions = {}): EnvironmentProviders",
        "parameters": [
            {
                "name": "options",
                "description": "Theme settings and initial mode."
            }
        ],
        "options": [
            {
                "name": "config",
                "type": "Partial<UiThemeConfig>",
                "description": "Override individual settings such as the cookie name, dark class, system mode availability,\nor theme data attribute.",
                "fallback": "Built-in theme settings"
            },
            {
                "name": "config.cookieName",
                "type": "string",
                "description": "Name of the cookie that stores the selected mode.",
                "fallback": "\"theme\""
            },
            {
                "name": "config.cookieMaxAgeDays",
                "type": "number",
                "description": "Cookie lifetime in days.",
                "fallback": "365"
            },
            {
                "name": "config.cookiePath",
                "type": "string",
                "description": "Path on which the cookie is available.",
                "fallback": "\"/\""
            },
            {
                "name": "config.darkClass",
                "type": "string",
                "description": "Class applied to the root element in dark mode.",
                "fallback": "\"dark\""
            },
            {
                "name": "config.defaultMode",
                "type": "\"system\" | \"light\" | \"dark\"",
                "description": "Mode used when no preference is available.",
                "fallback": "\"system\""
            },
            {
                "name": "config.enableSystem",
                "type": "boolean",
                "description": "Allow users to follow the system preference.",
                "fallback": "true"
            },
            {
                "name": "config.disableTransitionOnChange",
                "type": "boolean",
                "description": "Suppress transitions while switching themes.",
                "fallback": "true"
            },
            {
                "name": "config.dataAttribute",
                "type": "string | null",
                "description": "Optional root data attribute for the resolved palette. Set to null to omit it.",
                "fallback": "\"data-theme\""
            },
            {
                "name": "initialMode",
                "type": "ThemeMode | null",
                "description": "Initial mode supplied by the server, for example from a request cookie or a saved user\npreference.",
                "fallback": "null"
            }
        ],
        "code": "import { provideTheme } from '@ui/core/theme';\n\nexport const providers = [\n    provideTheme({ config: { defaultMode: 'light' } }),\n];"
    },
    {
        "name": "provideUi",
        "description": "Provides application or route defaults. Pass adaptive false on a route to opt out of\ninherited picker adaptation. A bare uiPreferences directive applies preferences to its subtree.",
        "signature": "provideUi(options: UiOptions = {}): Provider[]",
        "parameters": [],
        "options": [
            {
                "name": "host",
                "type": "() => UiHost",
                "description": "Create a native host adapter once per injector. Keep browser access inside the factory.",
                "fallback": "Inherited host, if available"
            },
            {
                "name": "adaptive",
                "type": "UiAdaptiveOptions | false",
                "description": "Pass provideUiAdaptiveControls options or use false to disable inherited picker adaptation.",
                "fallback": "Enabled"
            },
            {
                "name": "layout",
                "type": "UiLayoutOptions",
                "description": "Override individual provideUiLayout settings for this scope.",
                "fallback": "Inherited layout with automatic tabs at the root"
            },
            {
                "name": "preferences",
                "type": "UiPreferences | Signal<UiPreferences>",
                "description": "Pass a value or signal to provideUiPreferences. Apply it with uiPreferences.",
                "fallback": "Inherited preferences"
            }
        ],
        "code": "import { provideUi } from '@ui/components/drawer';\n\nexport const providers = [\n    provideUi({ layout: { tabs: 'auto' } }),\n];"
    },
    {
        "name": "provideUiAdaptiveControls",
        "description": "Enables adaptive pickers within the current injector. Nested providers override only the\nconfigured families. Installing an individual picker does not require this provider.",
        "signature": "provideUiAdaptiveControls(options: UiAdaptiveOptions = {}): Provider",
        "parameters": [
            {
                "name": "options",
                "description": "Local overrides for layout, localization and host navigation."
            }
        ],
        "options": [
            {
                "name": "breakpoint",
                "type": "number",
                "description": "Minimum width for anchored panels in CSS pixels. Zero keeps only the space check.",
                "fallback": "768"
            },
            {
                "name": "widthSource",
                "type": "\"container\" | \"viewport\"",
                "description": "Use container to limit the viewport width to the parent content box.",
                "fallback": "viewport"
            },
            {
                "name": "presentation",
                "type": "\"auto\" | \"anchored\" | \"drawer\" | \"fullscreen\"",
                "description": "Choose a panel mode when neither the component nor its family sets one.",
                "fallback": "auto"
            },
            {
                "name": "families",
                "type": "Partial<Record<UiPanelTask, UiPanelPresentation>>",
                "description": "Override select, combobox, menu, calendar or popover individually. Other keys inherit.",
                "fallback": "{}"
            },
            {
                "name": "dialogs",
                "type": "\"auto\" | \"bottom\" | \"fullscreen\" | \"centered\"",
                "description": "Choose dialog geometry separately from picker presentation.",
                "fallback": "auto"
            },
            {
                "name": "cascadeDrawer",
                "type": "boolean",
                "description": "Allow Cascade Select to open its compact drawer.",
                "fallback": "true"
            },
            {
                "name": "panelLabel",
                "type": "string",
                "description": "Fallback title when the control supplies no accessible label.",
                "fallback": "Options"
            },
            {
                "name": "doneLabel",
                "type": "string",
                "description": "Name the action that finishes a multiple selection.",
                "fallback": "Done"
            },
            {
                "name": "closeLabel",
                "type": "string",
                "description": "Accessible name of the close icon on a single selection panel.",
                "fallback": "Close"
            },
            {
                "name": "backLabel",
                "type": "string",
                "description": "Name the action that returns to the parent panel.",
                "fallback": "Back"
            },
            {
                "name": "expandable",
                "type": "boolean",
                "description": "Allow long drawers to snap between three heights.",
                "fallback": "true"
            },
            {
                "name": "searchThreshold",
                "type": "number",
                "description": "Minimum Select option count for automatic local search. Zero disables it.",
                "fallback": "100"
            },
            {
                "name": "expandLabel",
                "type": "string",
                "description": "Accessible name for increasing the drawer height.",
                "fallback": "Expand"
            },
            {
                "name": "collapseLabel",
                "type": "string",
                "description": "Accessible name for decreasing the drawer height.",
                "fallback": "Collapse"
            },
            {
                "name": "listenBack",
                "type": "(handle: () => boolean) => () => void",
                "description": "Subscribe while open. Stop at the first handled event and return an unsubscribe function.",
                "fallback": "Host or inherited listener, if available"
            }
        ],
        "code": "import { provideUiAdaptiveControls } from '@ui/components/drawer';\n\nexport const providers = [\n    provideUiAdaptiveControls({ families: { select: 'drawer' } }),\n];"
    },
    {
        "name": "provideUiButtonDefaults",
        "description": "Overrides only the specified settings for one injector. Register once per scope.\nExplicit component inputs take precedence and retain their original public types.",
        "signature": "provideUiButtonDefaults(defaults: UiButtonDefaults, origin?: string): Provider",
        "parameters": [
            {
                "name": "defaults",
                "description": "Family settings for an application, route or component subtree."
            },
            {
                "name": "origin",
                "description": "Name in the development inspector. Defaults to 'local provider'."
            }
        ],
        "options": [
            {
                "name": "size",
                "type": "\"default\" | \"sm\" | \"lg\" | \"xs\" | \"icon\" | \"icon-xs\" | \"icon-sm\" | \"icon-lg\"",
                "description": "Set the height or use an icon size for square buttons.",
                "fallback": "default"
            },
            {
                "name": "variant",
                "type": "\"default\" | \"ghost\" | \"destructive\" | \"outline\" | \"secondary\" | \"link\"",
                "description": "Choose the button style for actions and links.",
                "fallback": "default"
            },
            {
                "name": "focusableWhenDisabled",
                "type": "boolean",
                "description": "Keep disabled controls reachable by keyboard without enabling activation.",
                "fallback": "false"
            }
        ],
        "code": "import { provideUiButtonDefaults } from '@ui/components/button';\n\nexport const providers = [\n    provideUiButtonDefaults({ size: 'sm', variant: 'outline' }),\n];"
    },
    {
        "name": "provideUiDataTableDefaults",
        "description": "Overrides only the specified settings for one injector. Register once per scope.\nExplicit component inputs take precedence and retain their original public types.",
        "signature": "provideUiDataTableDefaults(defaults: UiDataTableDefaults, origin?: string): Provider",
        "parameters": [
            {
                "name": "defaults",
                "description": "Family settings for an application, route or component subtree."
            },
            {
                "name": "origin",
                "description": "Name in the development inspector. Defaults to 'local provider'."
            }
        ],
        "options": [
            {
                "name": "pageSize",
                "type": "number",
                "description": "Set rows per page. Zero disables local pagination. Server pages require a positive integer.",
                "fallback": "10"
            },
            {
                "name": "searchable",
                "type": "boolean",
                "description": "Show the search control for the table.",
                "fallback": "true"
            },
            {
                "name": "emptyText",
                "type": "string",
                "description": "Message for an empty result. An empty string suppresses the message.",
                "fallback": "No data (localized)"
            }
        ],
        "code": "import { provideUiDataTableDefaults } from '@ui/components/data-table';\n\nexport const providers = [\n    provideUiDataTableDefaults({ pageSize: 25, searchable: false }),\n];"
    },
    {
        "name": "provideUiIcons",
        "description": "Overrides named icons for an application or a component subtree. Nested providers inherit\nall mappings except the keys they replace. Direct Font Awesome inputs pass through unchanged.",
        "signature": "provideUiIcons(overrides: Readonly<Record<string, UiIcon>>): Provider",
        "parameters": [
            {
                "name": "overrides",
                "description": "Icons indexed by Lucide name. Single-layer and multilayer Font Awesome\ndefinitions work without global registration."
            }
        ],
        "options": [],
        "code": "import { provideUiIcons } from '@ui/utils';\n\nexport const providers = [\n    provideUiIcons({ check: { node: [['path', { d: 'M5 12l4 4L19 6' }]] } }),\n];"
    },
    {
        "name": "provideUiInputDefaults",
        "description": "Overrides only the specified settings for one injector. Register once per scope.\nExplicit component inputs take precedence and retain their original public types.",
        "signature": "provideUiInputDefaults(defaults: UiInputDefaults, origin?: string): Provider",
        "parameters": [
            {
                "name": "defaults",
                "description": "Family settings for an application, route or component subtree."
            },
            {
                "name": "origin",
                "description": "Name in the development inspector. Defaults to 'local provider'."
            }
        ],
        "options": [
            {
                "name": "uiSize",
                "type": "\"default\" | \"sm\" | \"lg\" | \"xs\" | \"md\" | \"xl\"",
                "description": "Set the size of native inputs, text fields, select triggers and combobox fields.",
                "fallback": "default"
            }
        ],
        "code": "import { provideUiInputDefaults } from '@ui/components/input';\n\nexport const providers = [\n    provideUiInputDefaults({ uiSize: 'sm' }),\n];"
    },
    {
        "name": "provideUiLayout",
        "description": "Inherit local choices from the parent injector without changing sibling applications.",
        "signature": "provideUiLayout(options: UiLayoutOptions): Provider",
        "parameters": [],
        "options": [
            {
                "name": "mobile",
                "type": "number",
                "description": "Width in CSS pixels below which the shell uses compact navigation.",
                "fallback": "640"
            },
            {
                "name": "desktop",
                "type": "number",
                "description": "Width in CSS pixels at which automatic navigation expands to a sidebar.",
                "fallback": "1024"
            },
            {
                "name": "table",
                "type": "\"auto\" | \"cards\" | \"table\"",
                "description": "Choose a table or cards. Automatic cards require column metadata or a summary template.",
                "fallback": "auto"
            },
            {
                "name": "navigation",
                "type": "\"auto\" | \"bottom\" | \"rail\" | \"side\"",
                "description": "Choose the App Shell navigation pattern independently of picker width.",
                "fallback": "auto"
            },
            {
                "name": "tabs",
                "type": "\"auto\" | \"scroll\" | \"select\"",
                "description": "Switch narrow tab lists to a selector or keep a scrollable strip.",
                "fallback": "scroll without provideUi, auto with provideUi"
            },
            {
                "name": "swipeActions",
                "type": "boolean",
                "description": "Allow supported rows to reveal actions by swiping.",
                "fallback": "true"
            },
            {
                "name": "touchTargets",
                "type": "\"inherit\" | \"auto\" | \"comfortable\"",
                "description": "Request comfortable targets through the preference scope.",
                "fallback": "auto"
            },
            {
                "name": "haptics",
                "type": "\"auto\" | \"off\"",
                "description": "Allow feedback through a connected host that supports it.",
                "fallback": "auto"
            },
            {
                "name": "contrast",
                "type": "\"more\" | \"system\"",
                "description": "Request extra contrast within the preference scope.",
                "fallback": "system"
            }
        ],
        "code": "import { provideUiLayout } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiLayout({ table: 'table', swipeActions: false }),\n];"
    },
    {
        "name": "provideUiPreferences",
        "description": "Sets preferences for an application or a route. A signal input supports switching preferences\nwithout replacing the injector. Use uiPreferences on a container to reflect the result in CSS.",
        "signature": "provideUiPreferences(preferences: UiPreferences | Signal<UiPreferences>): Provider",
        "parameters": [],
        "options": [
            {
                "name": "density",
                "type": "\"default\" | \"compact\" | \"comfortable\"",
                "description": "Set spacing for controls that follow the local density.",
                "fallback": "Inherited"
            },
            {
                "name": "language",
                "type": "string",
                "description": "Set the lang attribute. The application supplies translations and formatting.",
                "fallback": "Inherited"
            },
            {
                "name": "direction",
                "type": "\"ltr\" | \"rtl\"",
                "description": "Set the reading direction for descendants and their panels.",
                "fallback": "Inherited"
            },
            {
                "name": "motion",
                "type": "\"system\" | \"reduced\"",
                "description": "Reduce motion locally or follow the system preference.",
                "fallback": "Inherited"
            },
            {
                "name": "task",
                "type": "\"operator\" | \"account\" | \"touch\"",
                "description": "Select a task context for the subtree, including its active overlays.",
                "fallback": "Inherited"
            }
        ],
        "code": "import { provideUiPreferences } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiPreferences({ density: 'compact', motion: 'reduced' }),\n];"
    },
    {
        "name": "provideUiSdk",
        "description": "Registers keyboard typeahead through the integration entry point. Text matching and resizing\nwork without providers.",
        "signature": "provideUiSdk(): EnvironmentProviders",
        "parameters": [],
        "options": [],
        "code": "import { provideUiSdk } from '@ui/integrations/ui-sdk';\n\nexport const providers = [\n    provideUiSdk(),\n];"
    },
    {
        "name": "provideUiSdkTypeahead",
        "description": "Enables SDK typeahead in the current injection scope. Register it on a lazy route to keep\nbuilt-in search elsewhere.",
        "signature": "provideUiSdkTypeahead(): EnvironmentProviders",
        "parameters": [],
        "options": [],
        "code": "import { provideUiSdkTypeahead } from '@ui/integrations/ui-sdk';\n\nexport const providers = [\n    provideUiSdkTypeahead(),\n];"
    },
    {
        "name": "provideUiTableDefaults",
        "description": "Overrides only the specified settings for one injector. Register once per scope.\nExplicit component inputs take precedence and retain their original public types.",
        "signature": "provideUiTableDefaults(defaults: UiTableDefaults, origin?: string): Provider",
        "parameters": [
            {
                "name": "defaults",
                "description": "Family settings for an application, route or component subtree."
            },
            {
                "name": "origin",
                "description": "Name in the development inspector. Defaults to 'local provider'."
            }
        ],
        "options": [
            {
                "name": "density",
                "type": "\"default\" | \"compact\" | \"comfortable\"",
                "description": "Set row spacing for tables and data tables.",
                "fallback": "default"
            },
            {
                "name": "stickyHeader",
                "type": "boolean",
                "description": "Keep the header visible when the table scrolls.",
                "fallback": "false"
            }
        ],
        "code": "import { provideUiTableDefaults } from '@ui/components/table';\n\nexport const providers = [\n    provideUiTableDefaults({ density: 'compact', stickyHeader: true }),\n];"
    }
] as const;

export const PROFILE_EXAMPLES = [
    {
        "name": "Desktop",
        "code": "import { provideUi } from '@ui/components/drawer';\n\nexport const providers = [\n    provideUi({\n        adaptive: { families: { select: 'anchored' } },\n        layout: { tabs: 'scroll' },\n    }),\n];"
    },
    {
        "name": "Mobile",
        "code": "import { provideUi } from '@ui/components/drawer';\n\nexport const providers = [\n    provideUi({\n        adaptive: { families: { select: 'drawer' } },\n        layout: { tabs: 'select', touchTargets: 'comfortable' },\n    }),\n];"
    },
    {
        "name": "Tablet",
        "code": "import { provideUi } from '@ui/components/drawer';\n\nexport const providers = [\n    provideUi({\n        adaptive: { widthSource: 'container', breakpoint: 480 },\n        layout: { navigation: 'rail' },\n    }),\n];"
    },
    {
        "name": "WebView",
        "code": "import { provideUi } from '@ui/components/drawer';\nimport { webViewHost } from '@ui/integrations/mobile-host';\n\nexport const providers = [\n    provideUi({\n        host: () => webViewHost(),\n        adaptive: { families: { select: 'fullscreen' } },\n        layout: { touchTargets: 'comfortable' },\n    }),\n];"
    }
] as const;
