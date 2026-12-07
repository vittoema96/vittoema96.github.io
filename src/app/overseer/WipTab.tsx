import { useTranslation } from 'react-i18next';

/** Placeholder for an Overseer tab that is not ready yet. */
function WipTab() {
    const { t } = useTranslation();
    return (
        <section className="tabContent overseer-wip">
            <i className="fas fa-triangle-exclamation overseer-wip__icon" aria-hidden="true" />
            <span className="h3">{t('workInProgress')}</span>
            <p className="party-hint">{t('workInProgressHint')}</p>
        </section>
    );
}

export default WipTab;
