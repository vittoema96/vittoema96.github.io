import type { RawCharacter } from '@/features/character/model/types.ts';

type Currencies = Pick<RawCharacter, 'caps' | 'ncrDollars' | 'legionDenarius' | 'prewarMoney'>;
export type CurrencyDelta = Partial<Currencies>;

export function getCurrencyUpdate(
    character: Currencies,
    delta: CurrencyDelta | undefined,
    direction: 1 | -1,
): CurrencyDelta {
    return delta
        ? {
              caps: character.caps + direction * (delta.caps ?? 0),
              ncrDollars: character.ncrDollars + direction * (delta.ncrDollars ?? 0),
              legionDenarius: character.legionDenarius + direction * (delta.legionDenarius ?? 0),
              prewarMoney: character.prewarMoney + direction * (delta.prewarMoney ?? 0),
          }
        : {};
}

/**
 * Caps paid for `quantity` items of base cost `unitCost` at `rate` (1 = list price). The rate
 * applies to the whole stack, rounded down once (Corebook, Bulk Buy): 100 items of cost 1 at 120%
 * cost 120, not 100. House rule: a trade worth anything costs at least 1 cap.
 */
export function getTradeTotal(quantity: number, unitCost: number, rate: number): number {
    const exact = quantity * unitCost * rate;
    if (!(exact > 0)) {
        return 0;
    }
    // The epsilon absorbs float error such as 0.7 * 10 = 6.999…
    return Math.max(1, Math.floor(exact + 1e-9));
}
