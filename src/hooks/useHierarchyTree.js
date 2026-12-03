import { useState, useMemo } from "react";

/**
 * Node of the directory tree built from the category data.
 * @typedef {Object} TreeNode
 * @property {string} title Display name.
 * @property {string} key Unique identifier.
 * @property {string} date Startdate the node belongs to ("NA" if none).
 * @property {string} member Member the node belongs to ("NA" if none).
 * @property {string|null} section Chunk name, or null above the chunk level.
 * @property {string|null} chunk Chunk identifier.
 * @property {TreeNode[]} children Child nodes.
 * @property {Object<string, number>} diff_statuses_counters Status counts of the jobs shown directly on this node.
 */

/**
 * Adds the counts of `source` into `target`, status by status.
 *
 * @param {Object<string, number>} target Counters to update in place.
 * @param {Object<string, number>} source Counters to merge.
 */
const addCounters = (target, source) => {
  Object.entries(source).forEach(([status, count]) => {
    target[status] = (target[status] ?? 0) + count;
  });
};

/**
 * Returns the total number of jobs in a status counter object.
 *
 * @param {Object<string, number>} counters Status names mapped to their counts.
 * @returns {number} Total number of jobs.
 */
const countJobs = (counters) => Object.values(counters).reduce((total, count) => total + count, 0);

/**
 * Builds the directory-oriented tree used by the hierarchy view.
 *
 * @param {Object} treeData Tree data grouped by startdate, member and chunk.
 * @returns {TreeNode[]} The hierarchy tree nodes.
 */
const buildTreeDirs = (treeData) =>
  Object.entries(treeData).map(([date, members]) => {
    const memberNodes = [];
    let dateCounters = {};

    Object.entries(members).forEach(([member, sections]) => {
      const memberCounters = {};
      const sectionNodes = [];

      Object.entries(sections).forEach(([section, counters]) => {
        // Chunks with a single job are leaves: their job is shown on the parent.
        if (countJobs(counters) > 1) {
          sectionNodes.push({
            title: section,
            key: `${date}-${member}-${section}`,
            date,
            member,
            section,
            chunk: null,
            children: [],
            diff_statuses_counters: { ...counters },
          });
        } else {
          addCounters(memberCounters, counters);
        }
      });

      // If the member is "NA", its sections are the keys
      if (member === "NA") {
        dateCounters = memberCounters;
        memberNodes.push(...sectionNodes);
      } else {
        memberNodes.push({
          title: member,
          key: `${date}-${member}`,
          date,
          member,
          section: null,
          chunk: "NA",
          children: sectionNodes,
          diff_statuses_counters: memberCounters,
        });
      }
    });

    return {
      title: date === "NA" ? "Keys" : date,
      key: date,
      date,
      member: "NA",
      section: null,
      chunk: "NA",
      children: memberNodes,
      diff_statuses_counters: dateCounters,
    };
  });

/**
 * Builds the hierarchy tree and manages which nodes are expanded.
 *
 * @param {Object} params Hook parameters.
 * @param {Object|null} params.jobsCategoryTreeData Response containing `category_tree`.
 * @returns {{
 *   treeDirs: TreeNode[]|null,
 *   expandedNodes: Object<string, boolean>,
 *   handleNodeExpand: (event: React.SyntheticEvent, nodeKey: string) => void,
 *   handleAllNodesExpand: (event: React.SyntheticEvent, expand: boolean) => void,
 * }} Tree data and expansion handlers.
 */
const useHierarchyTree = ({ jobsCategoryTreeData }) => {
  const treeDirs = useMemo(
    () => (jobsCategoryTreeData?.category_tree ? buildTreeDirs(jobsCategoryTreeData.category_tree) : null),
    [jobsCategoryTreeData],
  );

  const [expandedNodes, setExpandedNodes] = useState({});

  /**
   * Toggles one node. Nodes are expanded by default, so the first toggle collapses it.
   *
   * @param {React.SyntheticEvent} event Click event (its propagation is stopped).
   * @param {string} nodeKey Key of the node to toggle.
   */
  const handleNodeExpand = (event, nodeKey) => {
    event.stopPropagation();
    setExpandedNodes((current) => ({
      ...current,
      [nodeKey]: current[nodeKey] === false,
    }));
  };

  /**
   * Expands or collapses every node that has children.
   *
   * @param {React.SyntheticEvent} event Click event (its propagation is stopped).
   * @param {boolean} expand True to expand all nodes, false to collapse them.
   */
  const handleAllNodesExpand = (event, expand) => {
    event.stopPropagation();
    if (!treeDirs) return;

    const nodesToExpand = {};
    const collectExpandable = (nodes) => {
      nodes.forEach((node) => {
        if (node.children?.length > 0) {
          nodesToExpand[node.key] = expand;
          collectExpandable(node.children);
        }
      });
    };

    collectExpandable(treeDirs);
    setExpandedNodes(nodesToExpand);
  };

  return {
    treeDirs,
    expandedNodes,
    handleNodeExpand,
    handleAllNodesExpand,
  };
};

export default useHierarchyTree;
