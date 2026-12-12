import type {
    EmblaCarouselType,
    EmblaOptionsType,
    EmblaPluginType,
} from 'embla-carousel';

/**
 * Carousel orientation.
 */
export type UiCarouselOrientation = 'horizontal' | 'vertical';

/**
 * Public carousel API.
 */
export type UiCarouselApi = EmblaCarouselType;

/**
 * Public carousel options. Accepts `axis` for compatibility with Embla, but `orientation`
 * determines the effective axis so scrolling matches layout and keyboard navigation.
 */
export type UiCarouselOptions = EmblaOptionsType;

/**
 * Public carousel plugin definitions.
 */
export type UiCarouselPlugin = EmblaPluginType;
