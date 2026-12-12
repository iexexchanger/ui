import type { UiToastPosition } from './toast.types';
import { splitPosition } from './toast.utils';

/** Dismissal direction after pointer release. */
export type ToastSwipeDirection = 'left' | 'right' | 'up' | 'down';

/** Pixel offset from the start of the gesture. */
export interface ToastSwipeMovement {
    readonly x: number;
    readonly y: number;
}

/** Rendered position captured when the user grabs the card. */
export interface ToastSwipeTransform extends ToastSwipeMovement {
    readonly scale: number;
}

/** Choose the axis once so diagonal movement cannot switch it mid-gesture. */
type SwipeAxis = 'horizontal' | 'vertical';

const DISMISS_DISTANCE = 40;
const REVERSE_CANCEL_DISTANCE = 10;
const AXIS_LOCK_DISTANCE = 1;

/**
 * Resolves a swipe without DOM reads or per-frame timers. Corner positions allow two outward
 * directions. Center positions allow one vertical direction. Inward movement meets resistance.
 * Reversing by 10 px cancels dismissal even if the card remains beyond the threshold.
 */
export class ToastSwipeGesture {
    private readonly horizontalSign: -1 | 0 | 1;
    private readonly verticalSign: -1 | 1;
    private axis: SwipeAxis | null = null;
    private displacement = 0;
    private maximumDisplacement = 0;
    private currentMovement: ToastSwipeMovement = { x: 0, y: 0 };

    /** Records the pointer position and permitted directions for one gesture. */
    public constructor(
        position: UiToastPosition,
        private readonly start: ToastSwipeMovement,
    ) {
        const { x, y } = splitPosition(position);
        this.horizontalSign = x === 'center' ? 0 : x === 'left' ? -1 : 1;
        this.verticalSign = y === 'top' ? -1 : 1;
    }

    /** Latest offset after applying the axis constraint and resistance. */
    public get movement(): ToastSwipeMovement {
        return this.currentMovement;
    }

    /** Returns a direction only for a swipe that reached the threshold and was not canceled. */
    public get dismissDirection(): ToastSwipeDirection | null {
        if (this.displacement <= DISMISS_DISTANCE
            || this.maximumDisplacement - this.displacement >= REVERSE_CANCEL_DISTANCE) {
            return null;
        }
        return this.axis === 'horizontal'
            ? (this.horizontalSign < 0 ? 'left' : 'right')
            : (this.verticalSign < 0 ? 'up' : 'down');
    }

    /** Updates coordinates and ignores cross-axis jitter once the gesture locks to an axis. */
    public update(pointer: ToastSwipeMovement): void {
        const x = pointer.x - this.start.x;
        const y = pointer.y - this.start.y;
        if (this.axis === null) {
            if (Math.hypot(x, y) < AXIS_LOCK_DISTANCE) {
                return;
            }
            this.axis = this.horizontalSign !== 0 && Math.abs(x) > Math.abs(y)
                ? 'horizontal'
                : 'vertical';
        }
        const vertical = this.axis === 'vertical';
        const distance = vertical ? y : x;
        const sign = vertical ? this.verticalSign : this.horizontalSign;
        this.displacement = distance * sign;
        this.maximumDisplacement = Math.max(this.maximumDisplacement, this.displacement);
        const resisted = this.displacement < 0 ? Math.sign(distance) * Math.sqrt(Math.abs(distance)) : distance;
        this.currentMovement = vertical ? { x: 0, y: resisted } : { x: resisted, y: 0 };
    }
}

/**
 * Extracts translation and scale from the browser's computed matrix. Read the current frame so
 * grabbing a card during animation cannot make it jump to its eventual position in the stack. Use
 * the fallback before the first browser measurement and in SSR tests.
 */
export function readToastSwipeTransform(value: string | undefined, fallback: ToastSwipeTransform): ToastSwipeTransform {
    const match = value?.match(/^matrix(3d)?\(([^)]+)\)$/);
    const numbers = match?.[2]?.split(',').map(Number);
    const is3d = match?.[1] === '3d';
    if (!numbers || numbers.length !== (is3d ? 16 : 6) || !numbers.every(Number.isFinite)) {
        return fallback;
    }
    const x = numbers[is3d ? 12 : 4];
    const y = numbers[is3d ? 13 : 5];
    const a = numbers[0];
    const b = numbers[1];
    if (x === undefined || y === undefined || a === undefined || b === undefined) {
        return fallback;
    }
    return { x, y, scale: Math.hypot(a, b) };
}
