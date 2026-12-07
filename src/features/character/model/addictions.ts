/**
 * Addictions a character can suffer from. One per family of substances (Corebook, Chems and
 * Beverages): every type of Buffout gives the Buffout addiction, every Mentats the Mentats one,
 * every alcoholic drink the alcohol one. Name and symptoms: data/sources/character-features/addictions.json.
 */
export const ADDICTION_IDS = [
    'addictionAlcohol',
    'addictionBuffout',
    'addictionCalmex',
    'addictionDaddyO',
    'addictionDayTripper',
    'addictionFury',
    'addictionJet',
    'addictionMedX',
    'addictionMentats',
    'addictionOverdrive',
    'addictionPsycho',
    'addictionStealthBoy',
    'addictionUltraJet',
    'addictionXCell',
] as const;
export type AddictionId = (typeof ADDICTION_IDS)[number];

/** Prefix of an addiction in the character's active effects: `effectAddicted:addictionJet`. */
export const ADDICTION_EFFECT_PREFIX = 'effectAddicted:';
