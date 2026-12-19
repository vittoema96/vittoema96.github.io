/**
 * Lists of saved entries (characters, GM slots): a plain list addressed by position, without
 * empty entries.
 */

/** Whether `index` names an entry, or the end of a list that still has room below `max`. */
export const isSlotIndex = (slots: readonly unknown[], index: number, max: number) =>
    Number.isInteger(index) &&
    index >= 0 &&
    (index < slots.length || (index === slots.length && slots.length < max));

/** A copy of the list with `value` at `index`, or added at the end when `index` is its length. */
export function withSlot<T>(slots: readonly T[], index: number, value: T): T[] {
    return index === slots.length
        ? [...slots, value]
        : slots.map((slot, i) => (i === index ? value : slot));
}
