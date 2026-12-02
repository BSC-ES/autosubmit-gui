import { cn } from "../../services/utils";

/**
 * A filter input component with a clear button.
 *
 * Renders a text input for filtering items, with an optional clear (X) button
 * that appears when the input has a value.
 *
 * @param {Object} props - Component props.
 * @param {string} props.nameFilter - The current filter value.
 * @param {Function} props.setNameFilter - Callback to update the filter value.
 * @param {string} [props.placeholder] - Placeholder text for the input (defaults to "Filter...").
 * @param {string} [props.clearTitle] - Tooltip text for the clear button (defaults to "Clear filter").
 * @param {string} [props.customClassName] - Custom class name for styling the container.
 *
 * @returns {JSX.Element} The rendered search bar component.
 */
const SearchBar = ({ nameFilter, setNameFilter, placeholder, clearTitle, customClassName }) => {
    return (
        <div className={cn(customClassName, "relative")}>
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
