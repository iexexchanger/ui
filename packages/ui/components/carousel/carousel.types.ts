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
 * The orientation input controls the axis for layout, scrolling and keyboard navigation.
 */
export type UiCarouselOptions = Omit<EmblaOptionsType, 'axis'>;

/**
 * Public carousel plugin definitions.
 */
export type UiCarouselPlugin = EmblaPluginType;
