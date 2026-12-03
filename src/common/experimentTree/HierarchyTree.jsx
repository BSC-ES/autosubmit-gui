import { forwardRef, useImperativeHandle, useMemo, useState } from "react";
import useHierarchyTree from "../../hooks/useHierarchyTree";
import { cn } from "../../services/utils";
import SearchBar from "./SearchBar";
import StatusBadges from "./StatusBadges";

/**
 * Directory node displayed by the hierarchy tree.
 * @typedef {Object} TreeDir
 * @property {string} key Unique identifier of the node.
 * @property {string} title Display name of the node.
 * @property {TreeDir[]} [children] Child nodes.
 * @property {Object<string, number>|null} [diff_statuses_counters] Status names mapped to their counts.
 */

/**
 * Renders a directory node, its status badges and, recursively, its children.
 *
 * @param {Object} props Component properties.
 * @param {TreeDir} props.node Directory node to render.
 * @param {string} [props.selectedKey] Key of the currently selected node.
 * @param {Object<string, boolean>} props.expandedNodes Expanded state by node key.
 * @param {boolean} props.forceExpanded Whether to ignore the collapsed state (e.g. while filtering).
 * @param {(node: TreeDir|null) => void} props.onNodeSelect Callback invoked when the node is clicked.
 * @param {(event: React.SyntheticEvent, key: string) => void} props.onNodeExpand Callback to toggle a node's expanded state.
 *
 * @returns {JSX.Element} The directory node.
 */
const TreeNode = ({ node, selectedKey, expandedNodes, forceExpanded, onNodeSelect, onNodeExpand }) => {
    const counters = node.diff_statuses_counters || {};
    const hasChildren = node.children?.length > 0;
    const isSelected = selectedKey === node.key;
    const isExpanded = forceExpanded || expandedNodes[node.key] !== false;

    return (
        <li>
            <div className="flex items-center my-0.5">
                {hasChildren ? (
                    <i
                        className={cn(
                            "fa-solid fa-caret-down mr-1 cursor-pointer transition-transform duration-300 ease-in-out",
                            !isExpanded && "-rotate-90",
                        )}
                        onClick={(event) => onNodeExpand(event, node.key)}
                    />
                ) : (
                    <span className="fa-solid mr-1 opacity-0" />
                )}
                <div
                    className="flex items-center gap-2 cursor-pointer"
                    onClick={(event) => {
                        event.stopPropagation();
                        onNodeSelect(node);
                        if (hasChildren && !isExpanded) {
                            onNodeExpand(event, node.key);
                        }
                    }}
                >
                    <i
                        className={cn(
                            "fa-solid",
                            hasChildren
                                ? (!isExpanded ? "fa-folder" : "fa-folder-open")
                                : (isSelected ? "fa-folder-open" : "fa-folder"),
                        )}
                    />
                    <span className={cn(
                        "px-1 py-[1px] hover:bg-gray-100 rounded select-none",
                        isSelected && "bg-blue-100 hover:bg-blue-200",
                    )}>
                        {node.title}
                    </span>
                </div>
                <StatusBadges counters={counters} />
            </div>
            {hasChildren && (
                <div className={cn(
                    "ml-6 grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-in-out",
                    !isExpanded
                        ? "grid-rows-[0fr] opacity-0"
                        : "grid-rows-[1fr] opacity-100",
                )}>
                    <div className="min-h-0">
                        <ul className="flex flex-col my-0.5">
                            {node.children.map((child) => (
                                <TreeNode
                                    key={child.key}
                                    node={child}
                                    selectedKey={selectedKey}
                                    expandedNodes={expandedNodes}
                                    forceExpanded={forceExpanded}
                                    onNodeSelect={onNodeSelect}
                                    onNodeExpand={onNodeExpand}
                                />
                            ))}
                        </ul>
                    </div>
                </div>
            )}
        </li>
    );
};

/**
 * Square button that expands or collapses every node of the tree.
 *
 * @param {Object} props Component properties.
 * @param {boolean} [props.collapse] Whether the button collapses (true) or expands (false) the nodes.
 * @param {(event: React.SyntheticEvent, expand: boolean) => void} props.onAllNodesExpand Callback to expand or collapse all nodes.
 *
 * @returns {JSX.Element} The toolbar button.
 */
const ToolbarButton = ({ collapse = false, onAllNodesExpand }) => {
    const title = collapse ? "Collapse all" : "Expand all";

    return (
        <button
            type="button"
            className={cn(
                "w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-md border border-neutral-300 active:scale-95 active:opacity-100 transition-transform",
                collapse
                    ? "bg-secondary-50 text-secondary hover:bg-secondary-100 active:bg-secondary-200"
                    : "bg-primary-50 text-primary hover:bg-primary-100 active:bg-primary-200",
            )}
            onClick={(event) => onAllNodesExpand(event, !collapse)}
            title={title}
            aria-label={title}
        >
            <i className={cn("fa-regular", collapse ? "fa-square-caret-up" : "fa-square-caret-down")} />
        </button>
    );
};

/**
 * Displays a navigable hierarchical representation of the workflow.
 *
 * @param {Object} props Component properties.
 * @param {(node: TreeDir|null) => void} props.onNodeSelect Callback invoked when a directory is selected, or with null when the selection is cleared.
 * @param {TreeDir|null} props.selectedNode Currently selected directory.
 * @param {TreeDir[]} props.jobsCategoryTreeData Category hierarchy data.
 * @param {boolean} [props.isTreeFetching] Whether the hierarchy is loading.
 * @param {() => void} [props.refetchTree] Function used to refresh the hierarchy.
 * @param {React.Ref<{ refetchTree: () => void }>} ref Exposes the tree refresh method to the parent.
 *
 * @returns {JSX.Element} The hierarchy tree UI.
 */
const HierarchyTree = forwardRef(function HierarchyTree(
    {
        onNodeSelect,
        selectedNode,
        jobsCategoryTreeData,
        isTreeFetching: providedTreeFetching,
        refetchTree: providedRefetchTree,
    },
    ref,
) {
    const {
        treeDirs,
        isTreeFetching,
        refetchTree,
        expandedNodes,
        handleNodeExpand,
        handleAllNodesExpand,
    } = useHierarchyTree({
        jobsCategoryTreeData,
        isTreeFetching: providedTreeFetching,
        refetchTree: providedRefetchTree,
    });

    useImperativeHandle(
        ref,
        () => ({ refetchTree }),
        [refetchTree],
    );

    const [nameFilter, setNameFilter] = useState("");
    const [isFilterActive, setIsFilterActive] = useState(false);
    const normalizedFilter = nameFilter.trim().toLowerCase();
    const filteredTreeDirs = useMemo(() => {
        if (!treeDirs || !normalizedFilter) return treeDirs;

        /**
         * Keeps matching nodes and their ancestors in the filtered hierarchy.
         *
         * @param {TreeDir[]} nodes Nodes to filter.
         * @returns {TreeDir[]} Filtered nodes.
         */
        const filterNodes = (nodes = []) => nodes
            .map((node) => {
                const children = filterNodes(node.children);
                const matches = node.title.toLowerCase().includes(normalizedFilter);

                return matches || children.length > 0
                    ? { ...node, children: matches ? node.children : children }
                    : null;
            })
            .filter(Boolean);

        return filterNodes(treeDirs);
    }, [normalizedFilter, treeDirs]);

    return (
        <>
            <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                    <SearchBar
                        nameFilter={nameFilter}
                        setNameFilter={setNameFilter}
                        placeholder="Filter directories..."
                        clearTitle="Clear directory filter"
                        onFocus={() => setIsFilterActive(true)}
                        onBlur={() => setIsFilterActive(false)}
                    />
                </div>
                <div className={cn(
                    "flex items-center gap-2 overflow-hidden whitespace-nowrap transition-[max-width,transform,opacity] duration-200 ease-in-out",
                    !nameFilter && !isFilterActive
                        ? "max-w-[5rem] translate-x-0 opacity-100"
                        : "pointer-events-none max-w-0 -translate-x-2 opacity-0",
                )}>
                    <ToolbarButton onAllNodesExpand={handleAllNodesExpand} />
                    <ToolbarButton collapse onAllNodesExpand={handleAllNodesExpand} />
                </div>
            </div>
            <div className="relative flex-1 min-h-0 mt-4">
                {!treeDirs && isTreeFetching ? (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-white">
                        <div className="spinner-border dark:invert" role="status" />
                    </div>
                ) : (
                    <div
                        className="h-full overflow-auto custom-scrollbar"
                        onClick={() => {
                            if (selectedNode) onNodeSelect(null);
                        }}
                    >
                        <ul className="w-fit min-w-full pr-6 text-sm flex flex-col gap-[0.35rem] py-1 font-thin text-neutral-800 font-helvetica">
                            {filteredTreeDirs?.length > 0 ? (
                                filteredTreeDirs.map((node) => (
                                    <TreeNode
                                        key={node.key}
                                        node={node}
                                        selectedKey={selectedNode?.key}
                                        expandedNodes={expandedNodes}
                                        forceExpanded={Boolean(normalizedFilter)}
                                        onNodeSelect={onNodeSelect}
                                        onNodeExpand={handleNodeExpand}
                                    />
                                ))
                            ) : (
                                <li className="px-2 text-gray-500">No directories found</li>
                            )}
                        </ul>
                    </div>
                )}
            </div>
        </>
    );
});

export default HierarchyTree;
