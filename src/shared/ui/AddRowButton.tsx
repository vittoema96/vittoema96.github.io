import './AddRowButton.css';

/** Dashed full-width "+ add" row at the end of a list. */
function AddRowButton({ label, onClick }: Readonly<{ label: string; onClick: () => void }>) {
    return (
        <button type="button" className="add-row-button" onClick={onClick}>
            <i className="fas fa-plus" aria-hidden="true" />
            <span>{label}</span>
        </button>
    );
}

export default AddRowButton;
