/**
 * A filter input component with a clear button.
 *
 * Renders a text input for filtering items, with an optional clear (X) button
 * that appears when the input has a value. Uses the available horizontal space.
 *
 * @param {Object} props - Component props.
 * @param {string} props.nameFilter - The current filter value.
 * @param {Function} props.setNameFilter - Callback to update the filter value.
 * @param {string} [props.placeholder] - Placeholder text for the input (defaults to "Filter...").
 * @param {string} [props.clearTitle] - Tooltip text for the clear button (defaults to "Clear filter").
 *
 * @returns {JSX.Element} The rendered search bar component.
 */
const SearchBar = ({ nameFilter, setNameFilter, placeholder, clearTitle }) => {
    return (
        <div className="relative flex-1">
            <input
                className="form-input w-full h-8 rounded-lg"
                placeholder={placeholder || "Filter..."}
                value={nameFilter}
                onChange={(event) => setNameFilter(event.target.value)}
            />
            {nameFilter && (
                <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800"
                    title={clearTitle || "Clear filter"}
                    onClick={() => setNameFilter("")}
                >
                    <i className="fa-solid fa-xmark" />
                </button>
            )}
        </div>
    );
};

export default SearchBar;
