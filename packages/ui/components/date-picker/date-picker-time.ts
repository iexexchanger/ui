/**
 * Validates time against a step in seconds from midnight. A required date still allows an empty
 * time. Invalid or nonpositive steps use the HTML default of 60 seconds. Fractional seconds stop at
 * milliseconds, as in `input type="time"`.
 *
 * Tolerance covers only floating-point error and never scales with the step, so even a full-day
 * step rejects an extra millisecond.
 *
 * @param value Time in HH:mm format with optional seconds and milliseconds.
 * @param step Seconds between valid times.
 * @returns Whether the time matches the format and step.
 */
export function isDatePickerTimeStepValid(value: string, step: number): boolean {
    if (value === '') {
        return true;
    }
    const parts = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,3}))?)?$/.exec(value);
    if (!parts) {
        return false;
    }
    const hours = Number(parts[1]);
    const minutes = Number(parts[2]);
    const seconds = Number(parts[3] ?? 0);
    const milliseconds = Number((parts[4] ?? '').padEnd(3, '0'));
    const elapsedMilliseconds = ((hours * 60 + minutes) * 60 + seconds) * 1000 + milliseconds;
    const effectiveStep = Number.isFinite(step) && step > 0 ? step : 60;
    if (elapsedMilliseconds === 0) {
        return true;
    }
    const stepMilliseconds = effectiveStep * 1000;
    if (!Number.isFinite(stepMilliseconds)) {
        return false;
    }
    const nearestStep = Math.round(elapsedMilliseconds / stepMilliseconds);
    const alignedMilliseconds = nearestStep * stepMilliseconds;
    // Use absolute error. A fraction of a large step would accept invalid milliseconds and diverge
    // from native time inputs.
    const tolerance = Number.EPSILON * elapsedMilliseconds * 4;
    return Math.abs(elapsedMilliseconds - alignedMilliseconds) <= tolerance;
}
