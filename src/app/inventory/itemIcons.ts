import type { CSSProperties } from 'react';
import { ITEM_ICON_URLS } from '@/app/inventory/itemIconData.ts';

/**
 * Inline `--image-url` for items that have no CSS icon rule (see scripts/build_item_icons.mjs).
 * Keys are "<kind>:<CATEGORY>", e.g. "apparel:combatArmor". Returns undefined when there is none,
 * so the data-icon rule in shared.css is used instead.
 */
export function itemIconStyle(key: string): CSSProperties | undefined {
    const url: string | undefined = ITEM_ICON_URLS[key];
    return url ? ({ '--image-url': url } as CSSProperties) : undefined;
}
