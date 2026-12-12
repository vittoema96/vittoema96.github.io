/**
 * A caps amount with the caps icon, as the trade popup shows its total; `small` for a sub-line.
 * Signed (+/−) by default; `signed={false}` for an amount that is neither won nor lost (a bet in play).
 */
function CapsAmount({
    value,
    small = false,
    signed = true,
}: Readonly<{ value: number; small?: boolean; signed?: boolean }>) {
    return (
        <span
            className={`${small ? 'h4' : 'h2'} caps-amount${signed && value < 0 ? ' text-failure' : ''}`}
        >
            {signed && value > 0 ? '+' : ''}
            {value}
            <span
                className={`themed-svg ${small ? 'icon-s' : 'icon-m'}`}
                data-icon="caps"
                aria-hidden="true"
            />
        </span>
    );
}

export default CapsAmount;
