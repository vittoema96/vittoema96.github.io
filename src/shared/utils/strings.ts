/** First letter upper case: 'arm' -> 'Arm'. */
export const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

/**
 * A name for a new unnamed entry: none while no entry is unnamed (empty or `base`), else
 * `base (n)` with the smallest n from 2 not taken: 'Unnamed', 'Unnamed (2)' -> 'Unnamed (3)'.
 */
export function nextNumberedName(
    names: readonly (string | undefined)[],
    base: string,
): string | undefined {
    if (!names.some(name => !name || name === base)) {
        return undefined;
    }
    let n = 2;
    while (names.includes(`${base} (${n})`)) {
        n++;
    }
    return `${base} (${n})`;
}
