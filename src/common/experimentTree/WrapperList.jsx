import { useMemo, useState } from "react";
import { cn } from "../../services/utils";
import SearchBar from "./SearchBar";
import StatusBadges from "./StatusBadges";

/**
 * Normalized wrapper used by the list.
 * @typedef {Object} Wrapper
 * @property {string} name Wrapper name.
 * @property {Object<string, number>|null} diff_statuses_counters Status names mapped to their counts.
 */

/**
 * Renders a single wrapper row with its status counters.
 *
 * @param {Object} props Component properties.
 * @param {Wrapper} props.wrapper Wrapper to display.
 * @param {boolean} props.isSelected Whether the wrapper is currently selected.
 * @param {(wrapper: Wrapper) => void} props.onWrapperSelect Callback invoked when the row is clicked.
 * 
 * @returns {JSX.Element} The wrapper row.
 */
const WrapperItem = ({ wrapper, isSelected, onWrapperSelect }) => {
    const counters = wrapper.diff_statuses_counters || {};
    const counter = Object.values(counters).reduce((acc, count) => acc + count, 0);

    return (
        <li
            className="flex items-start gap-2 mx-2 w-fit"
            onClick={(event) => {
                event.stopPropagation();
                onWrapperSelect(wrapper);
            }}
        >
            <i className="fa-solid fa-layer-group mt-1 text-primary" />
            <div className="bg-primary-400 text-white px-1.5 rounded-full text-[0.65rem]">
                {counter}
            </div>
            <div>
                <div className={cn(
                    "px-1 py-[1px] hover:bg-gray-100 rounded cursor-pointer select-none",
                    isSelected && "bg-blue-100 hover:bg-blue-200",
                )}>
                    {wrapper.name}
                </div>
            </div>
            <StatusBadges counters={counters} />
        </li>
    );
};

/**
 * Renders a filterable list of wrappers and their status counters by their normalized names.
 *
 * @param {Object} props Component properties.
 * @param {Object<string, Object<string, number>|null>|null} props.wrapperTree Wrapper names mapped to their status counters.
 * @param {(wrapper: Wrapper|null) => void} props.onWrapperSelect Callback invoked when a wrapper is selected.
 * @param {Wrapper|null} [props.selectedWrapper] Currently selected wrapper.
 * 
 * @returns {JSX.Element} The wrapper list component.
 */
const WrapperList = ({ wrapperTree, onWrapperSelect, selectedWrapper }) => {
    const [nameFilter, setNameFilter] = useState("");
    const normalizedFilter = nameFilter.trim().toLowerCase();

    // Map the wrapper tree into the normalized wrapper objects used by the list.
    const wrappers = useMemo(
        () => Object.entries(wrapperTree || {}).map(([wrapperName, statuses]) => ({
            name: wrapperName,
            diff_statuses_counters: statuses,
        })),
        [wrapperTree],
    );

    // Filter the wrappers by its normalized name.
    const filteredWrappers = useMemo(
        () => wrappers.filter((wrapper) => wrapper.name
            .toLowerCase()
            .includes(normalizedFilter)),
        [normalizedFilter, wrappers],
    );

    return (
        <>
            <SearchBar
                nameFilter={nameFilter}
                setNameFilter={setNameFilter}
                placeholder="Filter wrappers..."
                clearTitle="Clear wrapper filter"
            />
            <div className="relative flex-1 min-h-0 mt-4">
                <div
                    className="h-full overflow-auto custom-scrollbar"
                    onClick={() => {
                        if (selectedWrapper) onWrapperSelect(null);
                    }}
                >
                    <ul className="w-fit min-w-full pr-6 text-sm text-neutral-800 font-thin font-helvetica flex flex-col gap-[0.35rem] py-1">
                        {filteredWrappers.length > 0 ? (
                            filteredWrappers.map((wrapper) => (
                                <WrapperItem
                                    key={wrapper.name}
                                    wrapper={wrapper}
                                    isSelected={selectedWrapper?.name === wrapper.name}
                                    onWrapperSelect={onWrapperSelect}
                                />
                            ))
                        ) : (
                            <li className="px-2 text-gray-500">No wrappers found</li>
                        )}
                    </ul>
                </div>
            </div>
        </>
    );
};

export default WrapperList;
