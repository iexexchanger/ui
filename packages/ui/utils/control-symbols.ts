import type { UiIcon } from './icon';

/**
 * Creates a compact, package-independent indicator on a 20-unit square. The public name stays
 * the same across installations so an application can override just one control with
 * provideUiIcons. Each interactive control remains responsible for its accessible name.
 *
 * @param name Stable key in the application's icon map.
 * @param path Local stroke geometry. The control renderer reads only supported SVG attributes.
 * @returns A named outline with no dependency on a third-party icon set.
 */
function indicator(name: string, path: string): UiIcon {
    return { name, size: 20, native: true, node: [['path', { d: path }]] };
}

export const ArrowDown = /* @__PURE__ */ indicator('arrow-down', 'M10 2V17 M4 11L10 17 16 11');
export const CalendarDays = /* @__PURE__ */ indicator(
    'calendar-days',
    'M3 5H17V17H3Z M3 9H17 M6 3V6 M14 3V6',
);
export const Check = /* @__PURE__ */ indicator('check', 'M3 10L8 15 17 5');
export const ChevronDown = /* @__PURE__ */ indicator('chevron-down', 'M4 7L10 13 16 7');
export const ChevronLeft = /* @__PURE__ */ indicator('chevron-left', 'M13 4L7 10 13 16');
export const ChevronRight = /* @__PURE__ */ indicator('chevron-right', 'M7 4L13 10 7 16');
export const ChevronUp = /* @__PURE__ */ indicator('chevron-up', 'M4 13L10 7 16 13');
export const ChevronsLeft = /* @__PURE__ */ indicator(
    'chevrons-left',
    'M10 5L5 10 10 15 M16 5L11 10 16 15',
);
export const ChevronsRight = /* @__PURE__ */ indicator(
    'chevrons-right',
    'M4 5L9 10 4 15 M10 5L15 10 10 15',
);
export const Copy = /* @__PURE__ */ indicator('copy', 'M7 7H17V17H7Z M3 13V3H13');
export const Ellipsis = /* @__PURE__ */ indicator('ellipsis', 'M4 10h.5 M10 10h.5 M16 10h.5');
export const Eye = /* @__PURE__ */ indicator('eye', 'M2 10Q10 -1 18 10Q10 21 2 10Z M9 10H11');
export const EyeOff = /* @__PURE__ */ indicator(
    'eye-off',
    'M2 10Q10 -1 18 10Q10 21 2 10Z M3 3L17 17',
);
export const Minus = /* @__PURE__ */ indicator('minus', 'M4 10H16');
export const Plus = /* @__PURE__ */ indicator('plus', 'M4 10H16 M10 4V16');
export const Search = /* @__PURE__ */ indicator(
    'search',
    'M14 8A6 6 0 1 1 2 8A6 6 0 1 1 14 8 M13 13L18 18',
);

const circle = 'M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10Z ';
const progress = 'M17 10A7 7 0 1 1 10 3';
export const CircleCheck = /* @__PURE__ */ indicator('circle-check', circle + 'M6 10L9 13 14 7');
export const CircleExclamationPoint = /* @__PURE__ */ indicator(
    'circle-exclamation-point',
    circle + 'M10 6V10 M10 14v.1',
);
export const Info = /* @__PURE__ */ indicator('info', circle + 'M10 6v.1 M10 10V14');
export const Loader = /* @__PURE__ */ indicator('loader', progress);
export const LoaderCircle = /* @__PURE__ */ indicator('loader-circle', progress);
export const TriangleExclamationPoint = /* @__PURE__ */ indicator(
    'triangle-exclamation-point',
    'M2 17L10 3 18 17Z M10 9V11 M10 14v.1',
);
export const X = /* @__PURE__ */ indicator('x', 'M4 4L16 16 M16 4L4 16');
