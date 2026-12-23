import { RawCharacter } from '@/features/character/model/types.ts';
import type { Origin } from '@/features/character/origins/types.ts';
import { TraitId } from '@/features/character/feats/traits.ts';
import { SkillType } from '@/features/character/model/skills.ts';
import {
    getBlacklistedSpecialties,
    getWhitelistedSpecialties,
    getSpecialtySkillBonuses,
    getSpecialtyPointsBonus,
} from '@/features/character/feats/rules.ts';
import { PerkId } from '@/features/character/feats/perks.ts';

export function calculateSpecialties(raw: RawCharacter, origin: Origin, traits: TraitId[]) {
    const specialtiesSet = new Set(raw.specialties);

    getWhitelistedSpecialties(raw.perks, traits, origin).forEach(skill =>
        specialtiesSet.add(skill),
    );

    getBlacklistedSpecialties(raw.perks, traits, origin).forEach(skill =>
        specialtiesSet.delete(skill),
    );
    return [...specialtiesSet];
}

export function calculateSpecialtyPoints(
    specialties: SkillType[],
    origin: Origin,
    perks: PerkId[],
    traits: TraitId[],
) {
    let genericPointsUsed = 0;

    type BonusType = {
        bonus: number;
        skills: SkillType[];
    };
    const bonuses: BonusType[] = [
        ...getSpecialtySkillBonuses(perks, traits, origin).map(({ bonus, skills }) => ({
            bonus,
            skills: [...skills],
        })),
    ];

    specialties.forEach(skill => {
        let coveredByBonus = false;

        // One specialty uses one bonus point: the narrowest bonus that lists it first
        // (ie repair and science are in both brotherhoodInitiate and goodNatured).
        for (const b of bonuses.toSorted(
            (a, b) => a.skills.length - b.skills.length || a.bonus - b.bonus,
        )) {
            if (b.bonus > 0) {
                const index = b.skills.indexOf(skill);
                if (index > -1) {
                    coveredByBonus = true;
                    b.skills = b.skills.filter((_, i) => i !== index);
                    b.bonus -= 1;
                    break;
                }
            }
        }

        if (!coveredByBonus) {
            genericPointsUsed++;
        }
    });

    const totalGenericAllowed = 3 + getSpecialtyPointsBonus(perks, traits, origin);

    return {
        generic: totalGenericAllowed - genericPointsUsed,
        bonus: bonuses.map(b => {
            return { remaining: b.bonus, skills: b.skills };
        }),
    };
}
