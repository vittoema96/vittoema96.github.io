import { useTranslation } from 'react-i18next';
import Button from '@/shared/ui/Button.tsx';
import IconButton from '@/shared/ui/IconButton.tsx';
import Stepper from '@/shared/ui/Stepper.tsx';
import { useCharacter } from '@/app/character/CharacterContext.tsx';
import type { PowerArmorPiece } from '@/features/item/powerArmor.ts';
import { changeArmorPieceHp, setArmorPieceBroken } from '@/features/character/save/inventoryOps.ts';
import './ArmorPieceControls.css';

interface ArmorPieceControlsProps {
    piece: PowerArmorPiece;
    /** One row for the item card: the critical-hit toggle is an icon button. */
    compact?: boolean | undefined;
}

/**
 * Health points and damaged state of a Power Armor piece, mounted or not: an HP stepper and the
 * critical-hit toggle. Read-only sheets show the HP alone.
 */
function ArmorPieceControls({ piece, compact = false }: Readonly<ArmorPieceControlsProps>) {
    const { t } = useTranslation();
    const { updateCharacter, readOnly } = useCharacter();
    const { uid } = piece;
    const suffix = `/ ${piece.maxHp}`;
    const icon = `fas ${piece.broken ? 'fa-wrench' : 'fa-shield-heart'}`;
    const toggleLabel = t(piece.criticalHit ? 'armorPieceClearBroken' : 'armorPieceMarkBroken');
    // At 0 HP the piece is damaged anyway: there is nothing to mark
    const toggleDisabled = piece.hp === 0 && !piece.criticalHit;
    const toggle = () => {
        if (uid) {
            // From the latest save, not the rendered piece
            updateCharacter(prev => {
                const current = prev.items.find(item => item.uid === uid);
                return setArmorPieceBroken(prev, uid, current?.armorBroken !== true);
            });
        }
    };

    let hp = (
        <span className="armor-piece-controls__hp">
            {piece.hp} {suffix}
        </span>
    );
    if (!readOnly && uid) {
        hp = (
            <Stepper
                value={piece.hp}
                min={0}
                max={piece.maxHp}
                label={t('hp')}
                suffix={suffix}
                onChange={(_, delta) =>
                    updateCharacter(prev => changeArmorPieceHp(prev, uid, delta))
                }
            />
        );
    }

    if (compact) {
        return (
            <div
                className={`armor-piece-controls armor-piece-controls--compact${piece.broken ? ' is-broken' : ''}`}
            >
                <i className={icon} title={piece.broken ? t('armorPieceBroken') : t('hp')} />
                {hp}
                {!readOnly && (
                    <IconButton
                        size="s"
                        variant={piece.criticalHit ? 'primary' : 'secondary'}
                        icon="fas fa-burst"
                        label={toggleLabel}
                        disabled={toggleDisabled}
                        onClick={toggle}
                    />
                )}
            </div>
        );
    }

    return (
        <div className={`stack armor-piece-controls${piece.broken ? ' is-broken' : ''}`}>
            <p className="armor-piece-controls__name">
                <i className={icon} aria-hidden="true" /> {t(piece.id)}
            </p>
            {hp}
            {piece.broken && <p className="armor-piece-controls__state">{t('armorPieceBroken')}</p>}
            {!readOnly && (
                <div className="armor-piece-controls__actions">
                    <Button grow disabled={toggleDisabled} onClick={toggle}>
                        {toggleLabel}
                    </Button>
                </div>
            )}
        </div>
    );
}

export default ArmorPieceControls;
