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
        "description": "Provides application or route defaults. Pass adaptive false on a route to opt out of\ninherited picker adaptation. A bare uiPreferences directive applies preferences and the motion\npolicy to its subtree. Omit performance to retain the inherited rendering defaults.",
        "signature": "provideUi(options: UiOptions = {}): Provider[]",
        "parameters": [],
        "options": [
            {
                "name": "performance",
                "type": "UiPerformanceOptions",
                "description": "Configure optional motion, image preloading and table virtualization in this scope.",
                "fallback": "Inherited performance policy"
            },
            {
                "name": "profile",
                "type": "UiProfileOptions",
                "description": "Scope personal UI preferences to an application and account.",
                "fallback": "No persistent settings"
            },
            {
                "name": "resources",
                "type": "UiResourceDefaults",
                "description": "Configure idempotent reads. Sharing and caching are opt-in.",
                "fallback": "Inherit read defaults"
            },
            {
                "name": "errors",
                "type": "UiErrorOptions",
                "description": "Supply trusted messages and a notification destination for failures.",
                "fallback": "Localized inline errors"
            },
            {
                "name": "persistence",
                "type": "UiPersistenceOptions",
                "description": "Choose browser storage for explicitly approved draft fields.",
                "fallback": "Storage disabled"
            },
            {
                "name": "devtools",
                "type": "Provider[]",
                "description": "Optional development integration from provideUiDevtools, registered at bootstrap.",
                "fallback": "Disabled"
            },
            {
                "name": "shortcuts",
                "type": "UiShortcutMap | UiShortcutOptions | Signal<UiShortcutOptions>",
                "description": "Bind actions to keyboard combinations in uiShortcuts scopes.",
                "fallback": "Inherit the parent keymap"
            },
            {
                "name": "forms",
                "type": "UiFormOptions",
                "description": "Choose how forms handle incomplete edits and the first invalid field.",
                "fallback": "Inherited form policy"
            },
            {
                "name": "locale",
                "type": "UiLocaleOptions | Signal<UiLocaleOptions>",
                "description": "Supply regional defaults or switch languages with a signal.",
                "fallback": "Inherited language and formatting"
            },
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
        "name": "provideUiComboboxEditor",
        "description": "Install Combobox for searchable choices in the current injector.\nOther editor families retain their existing controls.",
        "signature": "provideUiComboboxEditor(): Provider",
        "parameters": [],
        "options": [],
        "code": "import { provideUiComboboxEditor } from '@ui/integrations/form-editors/combobox';\n\nexport const providers = [\n    provideUiComboboxEditor(),\n];"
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
        "name": "provideUiDateEditor",
        "description": "Install Date Picker for single dates and ranges in the current injector.\nOther editor families retain their existing controls.",
        "signature": "provideUiDateEditor(): Provider",
        "parameters": [],
        "options": [],
        "code": "import { provideUiDateEditor } from '@ui/integrations/form-editors/date';\n\nexport const providers = [\n    provideUiDateEditor(),\n];"
    },
    {
        "name": "provideUiDevtools",
        "description": "Install at application bootstrap. Alt+Shift+I opens the inspector in development.\nOptimized builds return no providers. The inspector is fetched only on first activation.",
        "signature": "provideUiDevtools(): Provider[]",
        "parameters": [],
        "options": [],
        "code": "import { provideUiDevtools } from '@ui/integrations/devtools';\n\nexport const providers = [\n    provideUiDevtools(),\n];"
    },
    {
        "name": "provideUiErrors",
        "description": "Scope a mapper and notification sink to an application, route or component.",
        "signature": "provideUiErrors(options: UiErrorOptions): Provider",
        "parameters": [],
        "options": [
            {
                "name": "map",
                "type": "(error: unknown, target: UiErrorTarget, path?: string) => UiIssue | null | undefined",
                "description": "Map trusted error codes to a safe message. Return null to suppress it.",
                "fallback": "Localized fallback by destination"
            },
            {
                "name": "notify",
                "type": "(issue: UiIssue) => void",
                "description": "Send one message to an application notification service. If it throws, the\nsame safe message remains available in the local issue signal.",
                "fallback": "Inline issue"
            }
        ],
        "code": "import { provideUiErrors } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiErrors({ notify: issue => toast.error(issue.message) }),\n];"
    },
    {
        "name": "provideUiFormEditors",
        "description": "Install adaptive pickers for Dynamic Form and Amount Field. Set a family to false to restore its\nnative controls, even under an inherited provider. Import a single family directly\nwhen other editor bundles should stay out of the application.",
        "signature": "provideUiFormEditors(options: UiFormEditorOptions = {}): Provider",
        "parameters": [
            {
                "name": "options",
                "description": "Families to enable or restore to native controls. Omitted families are enabled."
            }
        ],
        "options": [
            {
                "name": "select",
                "type": "boolean",
                "description": "Use Select for single and multiple choices and Amount Field units.",
                "fallback": "true"
            },
            {
                "name": "combobox",
                "type": "boolean",
                "description": "Use Combobox for searchable single choices.",
                "fallback": "true"
            },
            {
                "name": "date",
                "type": "boolean",
                "description": "Use Date Picker for single dates and date ranges.",
                "fallback": "true"
            }
        ],
        "code": "import { provideUiFormEditors } from '@ui/integrations/form-editors';\n\nexport const providers = [\n    provideUiFormEditors({ date: false }),\n];"
    },
    {
        "name": "provideUiForms",
        "description": "Merge confirmation and validation preferences with the parent scope.",
        "signature": "provideUiForms(options: UiFormOptions): Provider",
        "parameters": [],
        "options": [
            {
                "name": "protectUnsavedChanges",
                "type": "boolean",
                "description": "Include dirty dynamic forms in the nearest change scope.",
                "fallback": "false"
            },
            {
                "name": "focusFirstError",
                "type": "boolean",
                "description": "Focus the first invalid schema field after an unsuccessful submission.",
                "fallback": "true"
            },
            {
                "name": "confirm",
                "type": "(request: UiLeaveRequest) => UiLeaveDecision | Promise<UiLeaveDecision>",
                "description": "Replace the built-in dialog. Rejecting or returning cancel keeps the editor open.",
                "fallback": "Native modal with localized buttons"
            },
            {
                "name": "onError",
                "type": "(error: unknown) => void",
                "description": "Report an unsuccessful save or a failed confirmation to the owning application.",
                "fallback": "Keep the editor open"
            }
        ],
        "code": "import { provideUiForms } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiForms({ protectUnsavedChanges: true, focusFirstError: true }),\n];"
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
        "name": "provideUiLazyComboboxEditor",
        "description": "Defer Combobox for searchable single choices until the user activates a row.\nA failed import leaves the native editor available while the user retries.",
        "signature": "provideUiLazyComboboxEditor(load: UiPickerLoader = loadComboboxEditor): Provider",
        "parameters": [
            {
                "name": "load",
                "description": "Trusted adapter loader. By default the installed module is imported on demand."
            }
        ],
        "options": [],
        "code": "import { provideUiLazyComboboxEditor } from '@ui/integrations/form-editors/combobox/lazy';\n\nexport const providers = [\n    provideUiLazyComboboxEditor(),\n];"
    },
    {
        "name": "provideUiLazyDateEditor",
        "description": "Defer Date Picker for both single dates and date ranges until the user activates a row.\nA failed import leaves the native editor available while the user retries.",
        "signature": "provideUiLazyDateEditor(load: UiPickerLoader = loadDateEditor): Provider",
        "parameters": [
            {
                "name": "load",
                "description": "Trusted adapter loader. By default the installed module is imported on demand."
            }
        ],
        "options": [],
        "code": "import { provideUiLazyDateEditor } from '@ui/integrations/form-editors/date/lazy';\n\nexport const providers = [\n    provideUiLazyDateEditor(),\n];"
    },
    {
        "name": "provideUiLazySelectEditor",
        "description": "Defer Select for both single and multiple choices until the user activates a row.\nA failed import leaves the native editor available while the user retries.",
        "signature": "provideUiLazySelectEditor(load: UiPickerLoader = loadSelectEditor): Provider",
        "parameters": [
            {
                "name": "load",
                "description": "Trusted adapter loader. By default the installed module is imported on demand."
            }
        ],
        "options": [],
        "code": "import { provideUiLazySelectEditor } from '@ui/integrations/form-editors/select/lazy';\n\nexport const providers = [\n    provideUiLazySelectEditor(),\n];"
    },
    {
        "name": "provideUiLocale",
        "description": "Merge dictionary entries individually so a route can replace one label in a language.\nNo user language is stored outside the owning injector.",
        "signature": "provideUiLocale(options: UiLocaleOptions | Signal<UiLocaleOptions>): Provider",
        "parameters": [],
        "options": [
            {
                "name": "locale",
                "type": "string",
                "description": "BCP 47 language tag used for labels, calendar text and numeric formatting.",
                "fallback": "Component locale"
            },
            {
                "name": "fallback",
                "type": "string",
                "description": "Secondary language for untranslated labels.",
                "fallback": "en"
            },
            {
                "name": "timezone",
                "type": "string",
                "description": "IANA time zone used when a calendar or date picker does not specify one.",
                "fallback": "Component time zone"
            },
            {
                "name": "currency",
                "type": "string",
                "description": "Default ISO code for currency formatting. Plain numbers remain plain.",
                "fallback": "No default currency"
            },
            {
                "name": "firstDayOfWeek",
                "type": "0 | 1 | 2 | 3 | 4 | 5 | 6",
                "description": "First weekday, from Sunday (0) through Saturday (6).",
                "fallback": "Calendar default"
            },
            {
                "name": "messages",
                "type": "Readonly<Record<string, Readonly<Record<string, string>>>>",
                "description": "Plain text dictionaries by language tag. Parameters use named braces such as {count}.",
                "fallback": "English and Russian library labels"
            }
        ],
        "code": "import { provideUiLocale } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiLocale({ locale: 'ru-RU', timezone: 'Europe/Moscow', firstDayOfWeek: 1 }),\n];"
    },
    {
        "name": "provideUiPerformance",
        "description": "Configure rendering independently of Drawer. Repeating the provider in a child injector\noverrides only supplied options. Components without an explicit profile keep their defaults.",
        "signature": "provideUiPerformance(options: UiPerformanceOptions = {}): Provider[]",
        "parameters": [],
        "options": [
            {
                "name": "mode",
                "type": "\"auto\" | \"balanced\" | \"performance\" | \"quality\" | \"reduced\"",
                "description": "Choose a fixed policy or use browser hints after hydration.",
                "fallback": "auto"
            },
            {
                "name": "animations",
                "type": "'adaptive' | boolean",
                "description": "Allow optional motion unless the system or the reduced profile disables it.",
                "fallback": "adaptive"
            },
            {
                "name": "preloading",
                "type": "'adaptive' | 'auto' | boolean",
                "description": "Allow image preloading. Both auto and adaptive follow the selected mode.",
                "fallback": "adaptive"
            },
            {
                "name": "virtualization",
                "type": "'auto' | boolean",
                "description": "Allow eligible tables to window large pages when virtualPolicy is auto.",
                "fallback": "auto"
            }
        ],
        "code": "import { provideUiPerformance } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiPerformance({ mode: 'auto', preloading: false }),\n];"
    },
    {
        "name": "provideUiPersistence",
        "description": "Set storage defaults without persisting any data automatically.",
        "signature": "provideUiPersistence(options: UiPersistenceOptions): Provider",
        "parameters": [],
        "options": [
            {
                "name": "storage",
                "type": "'local' | 'session' | false",
                "description": "Storage for approved drafts. Use false to disable an inherited setting.",
                "fallback": "false"
            },
            {
                "name": "version",
                "type": "number",
                "description": "Integer schema version used to discard incompatible drafts.",
                "fallback": "1"
            }
        ],
        "code": "import { provideUiPersistence } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiPersistence({ storage: 'session', version: 1 }),\n];"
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
                "description": "Set the lang attribute independently of regional formatting.",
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
        "name": "provideUiProfile",
        "description": "Enable personal settings for one application or tenant. No form values are captured.",
        "signature": "provideUiProfile(options: UiProfileOptions): Provider",
        "parameters": [],
        "options": [
            {
                "name": "application",
                "type": "string",
                "description": "Namespace shared by one application.",
                "fallback": "Required"
            },
            {
                "name": "account",
                "type": "Signal<string | null>",
                "description": "Stable tenant and account key. Supply null on logout.",
                "fallback": "Required"
            },
            {
                "name": "storage",
                "type": "'local' | 'session' | 'memory' | UiPreferenceStorage",
                "description": "Browser store or application-owned adapter.",
                "fallback": "Required"
            },
            {
                "name": "version",
                "type": "number",
                "description": "Positive integer used by migrations.",
                "fallback": "1"
            },
            {
                "name": "lifetimeMs",
                "type": "number",
                "description": "Expire preferences after the specified duration in milliseconds.",
                "fallback": "No expiry"
            },
            {
                "name": "clearOnLogout",
                "type": "boolean",
                "description": "Remove active saved settings when the account becomes null.",
                "fallback": "true"
            }
        ],
        "code": "import { provideUiProfile } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiProfile({application:'console',account:userId,storage:'session'}),\n];"
    },
    {
        "name": "provideUiResources",
        "description": "Configure optional caching, request sharing and recovery within an injector.",
        "signature": "provideUiResources(settings: UiResourceDefaults): Provider",
        "parameters": [],
        "options": [
            {
                "name": "cacheTime",
                "type": "number",
                "description": "Reuse a completed page for this many milliseconds.",
                "fallback": "0"
            },
            {
                "name": "deduplicate",
                "type": "boolean",
                "description": "Share matching in-flight reads for the same loader.",
                "fallback": "false"
            },
            {
                "name": "retry",
                "type": "number",
                "description": "Additional attempts after a failed read, capped at three.",
                "fallback": "0"
            },
            {
                "name": "debounce",
                "type": "number",
                "description": "Wait for typing to pause before searching, in milliseconds.",
                "fallback": "0"
            },
            {
                "name": "reconnect",
                "type": "boolean",
                "description": "Retry the last failed read when the browser comes online.",
                "fallback": "false"
            },
            {
                "name": "scope",
                "type": "Signal<string>",
                "description": "Stable tenant and account key. Update on login and logout.",
                "fallback": "Current injector and language"
            }
        ],
        "code": "import { provideUiResources } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiResources({ deduplicate: true, cacheTime: 15000 }),\n];"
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
        "name": "provideUiSelectEditor",
        "description": "Install Select for single and multiple choices in Dynamic Form and for Amount Field units.\nThe nearest adaptive controls provider determines when the list opens in a drawer.",
        "signature": "provideUiSelectEditor(): Provider",
        "parameters": [],
        "options": [],
        "code": "import { provideUiSelectEditor } from '@ui/integrations/form-editors/select';\n\nexport const providers = [\n    provideUiSelectEditor(),\n];"
    },
    {
        "name": "provideUiShortcuts",
        "description": "Register a map directly or supply reactive options for a user-editable keymap.",
        "signature": "provideUiShortcuts(options: UiShortcutMap | UiShortcutOptions | Signal<UiShortcutOptions>): Provider",
        "parameters": [],
        "options": [
            {
                "name": "enabled",
                "type": "boolean",
                "description": "Enable keyboard dispatch in this scope.",
                "fallback": "true"
            },
            {
                "name": "bindings",
                "type": "UiShortcutMap",
                "description": "Map combinations such as mod+shift+f to stable IDs.",
                "fallback": "Action definitions"
            },
            {
                "name": "allowInEditable",
                "type": "boolean",
                "description": "Permit modified shortcuts inside editable controls. Bare keys remain reserved for typing.",
                "fallback": "false"
            }
        ],
        "code": "import { provideUiShortcuts } from '@ui/core/behavior';\n\nexport const providers = [\n    provideUiShortcuts({ 'mod+s': 'save', 'mod+k': 'search' }),\n];"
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
        "name": "Editor",
        "code": "import { provideUi } from '@ui/components/drawer';\n\nexport const providers = [\n    provideUi({\n        locale: {\n            locale: 'ru-RU',\n            fallback: 'en',\n            timezone: 'Europe/Moscow',\n            currency: 'RUB',\n            firstDayOfWeek: 1,\n        },\n        adaptive: { widthSource: 'container', breakpoint: 768 },\n        layout: { navigation: 'auto', table: 'auto', touchTargets: 'auto' },\n        shortcuts: { enabled: true, bindings: { 'mod+s': 'save', 'mod+k': 'search' } },\n        forms: { protectUnsavedChanges: true, focusFirstError: true },\n        persistence: { storage: 'session', version: 1 },\n    }),\n];"
    },
    {
        "name": "WebView",
        "code": "import { provideUi } from '@ui/components/drawer';\nimport { webViewHost } from '@ui/integrations/mobile-host';\n\nexport const providers = [\n    provideUi({\n        host: () => webViewHost(),\n        adaptive: { families: { select: 'fullscreen' } },\n        layout: { touchTargets: 'comfortable' },\n    }),\n];"
    }
] as const;
