import { useEffect, useMemo, useRef, useState } from "react";
import { autosubmitApiV4 } from "../services/autosubmitApiV4";
import { Link, useParams, useSearchParams } from "react-router-dom";
import useASTitle from "../hooks/useASTitle";
import useBreadcrumb from "../hooks/useBreadcrumb";
import RunsModal from "../common/RunsModal";
import BottomPanel from "../common/BottomPanel";
import { ChangeStatusModal } from "../common/ChangeStatusModal";
import ExperimentEtaPanel from "../common/ExperimentEtaPanel";
import { cn, JOB_STATUSES } from "../services/utils";
import FetchJobDetailCard from "../common/FetchJobDetailCard";
import JobList from "../common/JobList";
import HierarchyTree from "../common/experimentTree/HierarchyTree";
import WrapperList from "../common/experimentTree/WrapperList";
import Paginator from "../common/Paginator";
import DragableSeparator from "../common/DragableSeparator";

const DEFAULT_ITEMS_PER_PAGE = 100;
const ITEMS_PER_PAGE_OPTIONS = [DEFAULT_ITEMS_PER_PAGE, 500, 1000];
const AS_HIERARCHY = ["date", "member", "section", "chunk"];
const CLEARED_DIR = Object.fromEntries(AS_HIERARCHY.map((k) => [k, null]));
const POLLING_INTERVAL = 5000;

/** Creates the initial job selection state. */
const createEmptySelection = () => ({
  jobNames: new Set(),
  lastClickedJob: null,
});

const ExperimentTree = () => {
  // Route, query-string and DOM references
  const routeParams = useParams();
  useASTitle(`Experiment ${routeParams.expid} tree`);
  useBreadcrumb([
    {
      name: `Experiment ${routeParams.expid}`,
      route: `/experiment/${routeParams.expid}`,
    },
    {
      name: `Tree View`,
      route: `/experiment/${routeParams.expid}/tree`,
    },
  ]);
  const [searchParams, setSearchParams] = useSearchParams();

  const fetchJobDetailCardRef = useRef(null);


  // Component state
  const [jobNameInput, setJobNameInput] = useState(searchParams.get("job_name") || "")
  const [activeMonitor, setActiveMonitor] = useState(false);
  const [isTreeExpanded, setIsTreeExpanded] = useState(true);
  const [areWrappersExpanded, setAreWrappersExpanded] = useState(
    () => Boolean(searchParams.get("wrapper")),
  );
  const [treeHeight, setTreeHeight] = useState(60);
  const [isResizingSections, setIsResizingSections] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [leftColumnWidth, setLeftColumnWidth] = useState(30);
  const [isResizingColumns, setIsResizingColumns] = useState(false);
  const [selection, setSelection] = useState(createEmptySelection);
  const [showRunsM, setShowRunsM] = useState(false);

  // TODO: Enable run selection once the API supports it again (#446)
  // const [selectedRun, setSelectedRun] = useState({
  //   run_id: null,
  //   created: null,
  // });


  // Derived values from the URL
  const jobName = searchParams.get("job_name") || undefined;
  const wrapper = searchParams.get("wrapper") || undefined;
  const currentPage = Number(searchParams.get("page") ?? 1);


  /**
   * Directory selected in the experiment tree, derived from the query string.
   *
   * Only `date`, `member`, `section` and `chunk` that are present in the URL are
   * included. `"NA"` is kept because it is a meaningful value for the API
   * (e.g. `member: "NA"` selects jobs without a member). `null` or missing
   * values are omitted. `key` mirrors the key of the matching `TreeNode`, so
   * the tree can highlight it.
   *
   * @returns {{
   *   date: string,
   *   member?: string,
   *   section?: string,
   *   chunk?: string,
   *   key: string,
   * }|null} The selected directory, or `null` if `date` is missing.
   */
  const selectedDir = useMemo(() => {
    const dir = {};
    AS_HIERARCHY.forEach((k) => {
      const v = searchParams.get(k);
      if (v) dir[k] = v;
    });
    if (!dir.date) return null;
    const { date, member = "NA", section } = dir;
    dir.key = section
      ? `${date}-${member}-${section}`
      : member !== "NA"
        ? `${date}-${member}`
        : date;
    return dir;
  }, [searchParams]);

  /**
   * Reads the selected status from the query string.
   *
   * @returns {string|undefined} A valid job status or `undefined`, 
   * which disables the filter.
   */
  const status = useMemo(() => {
    const raw = searchParams.get("status")
    return JOB_STATUSES.includes(raw) ? raw : undefined
  }, [searchParams])

  /**
   * Reads the page size from the query string.
   * 
   * Only values included in `ITEMS_PER_PAGE_OPTIONS` are accepted.
   * Invalid values fall back to `DEFAULT_ITEMS_PER_PAGE`.
   *
   * @returns {number} A valid page size.
   */
  const pageSize = useMemo(() => {
    const raw = searchParams.get("page_size")
    const size = parseInt(raw || "", 10)

    // Ignore non-valid or non-whitelisted values
    if (!Number.isFinite(size) || !ITEMS_PER_PAGE_OPTIONS.includes(size)) {
      return DEFAULT_ITEMS_PER_PAGE
    }

    return size
  }, [searchParams])


  // Experiment data queries
  const {
    currentData: jobsData,
    isFetching: isJobsFetching,
    isUninitialized: isJobsUninitialized,
    refetch: refetchJobs,
  } = autosubmitApiV4.endpoints.getExperimentJobs.useQuery(
    {
      expid: routeParams.expid,
      view: "extended",
      job_name: jobName,
      status: status,
      page: currentPage,
      page_size: pageSize,
      date: selectedDir?.date || undefined,
      member: selectedDir?.member || undefined,
      section: selectedDir?.section || undefined,
      chunk: selectedDir?.chunk || undefined,
      wrapper,
    },
    {
      skip: (!selectedDir && !wrapper) || !Number.isInteger(currentPage) || currentPage < 1,
      pollingInterval: activeMonitor ? POLLING_INTERVAL : 0,
    },
  );

  const {
    currentData: jobsCategoryTreeData,
    isFetching: isTreeFetching,
    refetch: refetchTree,
  } = autosubmitApiV4.endpoints.getJobsCategoryTree.useQuery({
    expid: routeParams.expid,
  }, {
    pollingInterval: activeMonitor ? POLLING_INTERVAL : 0,
  });


  // Derived values from the fetched data
  const categoryTree = jobsCategoryTreeData?.category_tree;
  const wrapperTree = jobsCategoryTreeData?.wrapper_tree;
  const totalItems = jobsData?.pagination?.total_items;
  const pageItems = jobsData?.pagination?.page_items;
  const totalPages = jobsData?.pagination?.total_pages;


  // Derived values from both the URL and fetched data
  /**
   * Wrapper selected in the wrappers list, derived from the query string and
   * the fetched wrapper tree.
   *
   * Its status counters come from `wrapperTree` and are empty until the tree
   * is loaded or if the wrapper does not exist in it.
   *
   * @returns {{
   *   name: string,
   *   diff_statuses_counters: Object<string, number>,
   * }|null} The selected wrapper, or `null` if no wrapper is in the URL.
   */
  const selectedWrapper = useMemo(
    () => wrapper
      ? { name: wrapper, diff_statuses_counters: wrapperTree?.[wrapper] ?? {} }
      : null,
    [wrapper, wrapperTree],
  );


  // User actions
  /** Toggles polling of the experiment data. */
  const toggleActiveMonitor = () => {
    setActiveMonitor(!activeMonitor);
  };

  /**
   * Updates the query string, preserving every parameter not mentioned in `patch`.
   * A `null`, `undefined` or empty value removes the parameter.
   *
   * @param {Object<string, string|number|null|undefined>} patch Parameters to set or remove.
   * @param {boolean} [replace=false] Whether to replace the current history entry instead of pushing a new one.
   */
  const updateParams = (patch, replace = false) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([key, value]) => {
        if (value == null || value === "") next.delete(key);
        else next.set(key, String(value));
      });
      return next;
    }, { replace });
  };

  /** Selects a directory. Wrapper-specific URL state is cleared. */
  const handleDirSelect = (dir) =>
    updateParams({
      ...CLEARED_DIR,
      ...(dir && Object.fromEntries(AS_HIERARCHY.map((k) => [k, dir[k]]))),
      wrapper: null,
      page: dir ? 1 : null,
    });

  /** Selects a wrapper. Directory-specific URL state is cleared. */
  const handleWrapperSelect = (wrapper) =>
    updateParams({
      ...CLEARED_DIR,
      wrapper: wrapper?.name,
      page: wrapper ? 1 : null,
    });

  /**
   * Changes just the current page in the query.
   *
   * @param {{selected: number}} event - Pagination event from `Paginator`.
   */
  const handlePageClick = (e) => updateParams({ page: e.selected });

  /** Applies the job-name input as a URL filter. */
  const handleJobSearch = () =>
    updateParams({ job_name: jobNameInput.trim(), page: selectedDir || wrapper ? 1 : null });

  /** Removes the job-name URL filter. */
  const handleClearJobSearch = () => {
    setJobNameInput("");
    updateParams({ job_name: null, page: selectedDir || wrapper ? 1 : null });
  }

  /** Refreshes the category tree. */
  const handleRefetch = () => {
    refetchTree();
    if (!isJobsUninitialized) {
      refetchJobs();
    }
    fetchJobDetailCardRef.current?.refetch();
  };

  /** Opens or closes the "change status" modal. */
  const toggleModal = () => {
    setShowModal(!showModal);
  };

  // /** Change run selection. */
  // TODO: Enable run selection once the API supports it again (#446)
  // const handleRunSelect = (item) => {
  //   // handleClear();
  //   setSelectedRun(item);
  //   setShowRunsM(false);
  // };

  /** Clears the selected run so the latest run is used. */
  // TODO: Enable run selection once the API supports it again (#446)
  // const handleResetRun = () => {
  //   handleRunSelect({
  //     run_id: null,
  //     created: null,
  //   });
  // };

  /** Toggles visibility of the run selector modal. */
  const toggleShowRunsM = () => {
    setShowRunsM(!showRunsM);
  };

  /** Moves the directory selection back to a breadcrumb level. */
  const handleBreadcrumbClick = (item) => {
    const selectedNode = { ...selectedDir };
    const clickedLevel = AS_HIERARCHY.indexOf(item.key);

    AS_HIERARCHY.slice(clickedLevel + 1).forEach((level) => {
      selectedNode[level] = "NA";
    });
    // API requires to explicitly set the chunk to "NA" for directories that are not chunks
    selectedNode.chunk = "NA"; // A previous breadcrumb will never be a chunk
    delete selectedNode.section; // Chunk and section are mutually exclusive
    handleDirSelect(selectedNode);
  };


  // Parameter safeguards
  /**
   * Checks whether the requested page is valid given the total pages
   * returned by the API. If not, navigates back to the first page.
   */
  useEffect(() => {
    if (!Number.isInteger(currentPage) || currentPage < 1 || currentPage > (totalPages || Infinity)) {
      updateParams({ page: 1 }, true);
    }
  }, [currentPage, totalPages]);


  // Effects that react to fetched data or selection changes
  /**
   * Clears the current selection whenever the experiment context changes.
   */
  useEffect(() => {
    setSelection(createEmptySelection());
  }, [routeParams.expid]);

  /** Clears the last clicked job of a selection when the context changes. */
  useEffect(() => {
    setSelection((prev) =>
      !prev.lastClickedJob ? prev : { ...prev, lastClickedJob: null },
    );
  }, [selectedDir?.key, wrapper, currentPage, pageSize, jobName, status]);

  /**
   * Synchronizes the job name input with the currently applied value
   * from the query string.
   */
  useEffect(() => {
    setJobNameInput(jobName || "");
  }, [jobName]);


  // Derived values for rendering
  const areWrappersAvailable = Object.keys(wrapperTree ?? {}).length > 0;
  const isJobsLoading = isJobsFetching && !jobsData;
  const jobs = jobsData?.jobs || [];
  const etaPanel = activeMonitor ? (
    <ExperimentEtaPanel
      activeMonitor={activeMonitor}
      expid={routeParams.expid}
      pklData={jobsData}
      sectionsTree={categoryTree || {}}
      jobs={jobs}
    />
  ) : null;

  const breadcrumbItems = [
    ["date", selectedDir?.date],
    ["member", selectedDir?.member],
    ["section", selectedDir?.section],
  ]
    .filter(([, value]) => value != null && value !== "NA")
    .map(([key, value]) => ({ key, value }));

  const showPaginator = (selectedDir || selectedWrapper)
    && totalPages > 1
    && !isJobsLoading;

  const jobsCountLabel = 
    <span className="ml-auto text-gray-500 text-sm">
      Showing <span className="font-semibold">{pageItems}</span> of <span className="font-bold">{totalItems || 0}</span> jobs
    </span>
  ;

  const singleSelectedJobName = selection.jobNames.size === 1 ? [...selection.jobNames][0] : null;

  const expandTree = isTreeExpanded || !areWrappersAvailable; // Safeguard to expand the tree if wrappers are not available

  return (
    <>
      <RunsModal
        show={showRunsM}
        onHide={toggleShowRunsM}
        expid={routeParams.expid}
      // onRunSelect={handleRunSelect} TODO: Enable run selection once the API supports it again (#446)
      />
      <div className="w-full flex flex-col gap-4 grow">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center">
            <button
              className={"btn btn-primary font-bold"}
              title="Select run"
              onClick={toggleShowRunsM}
            >
              <i className="fa-solid fa-clock-rotate-left me-2" /> View runs
            </button>
            {/* TODO: Enable run selection once the API supports it again (#446)
            <button
              className={
                "btn btn-primary font-bold" +
                (selectedRun?.run_id ? " rounded-e-none" : "")
              }
              title="Select run"
              onClick={toggleShowRunsM}
            >
              <i className="fa-solid fa-clock-rotate-left me-2" /> Run:{" "}
              {(selectedRun.run_id && selectedRun.created) || "Latest"}
            </button>
            {selectedRun?.run_id && (
              <button
                className="btn btn-light text-primary rounded-s-none ring-1 ring-inset ring-neutral-300"
                title="Reset to latest"
                onClick={handleResetRun}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            )} */}
          </div>
          <div className="flex items-center gap-2">
            <button
              className={
                "btn font-bold px-4 text-nowrap " +
                (activeMonitor ? "btn-danger" : "btn-success")
              }
              onClick={toggleActiveMonitor}
            >
              {activeMonitor ? "STOP MONITORING" : "START MONITOR"}
            </button>
            <button
              className="btn btn-success font-bold"
              title="Refresh data"
              onClick={handleRefetch}
            >
              <i className="fa-solid fa-rotate-right"></i>
            </button>
          </div>
        </div>

        <div
          className="group relative flex flex-col gap-2 lg:grow lg:basis-0 lg:min-h-[50vh] lg:flex-row lg:gap-0"
          onMouseMove={(event) => {
            if (!isResizingColumns && !isResizingSections) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            if (isResizingColumns) {
              const width = ((event.clientX - bounds.left) / bounds.width) * 100;
              setLeftColumnWidth(Math.min(50, Math.max(20, width)));
            }
            if (isResizingSections && expandTree && areWrappersExpanded) {
              const height = ((event.clientY - bounds.top) / bounds.height) * 100;
              setTreeHeight(Math.min(80, Math.max(20, height)));
            }
          }}
          onMouseUp={() => {
            setIsResizingColumns(false);
            setIsResizingSections(false);
          }}
          onMouseLeave={() => {
            setIsResizingColumns(false);
            setIsResizingSections(false);
          }}
        >
          <div
            className="relative flex h-[50vh] min-h-0 w-full flex-col lg:h-auto lg:max-h-full lg:w-[var(--left-column-width)]"
            style={{ "--left-column-width": `${leftColumnWidth}%` }}
            data-sections-panel
          >
            <section className={cn(
              "flex min-h-0 flex-col overflow-hidden rounded-lg border bg-white p-3 mb-1",
              expandTree ? "h-[50vh] lg:[flex-grow:var(--tree-flex-grow)] lg:basis-0" : "h-auto lg:flex-none",
            )} style={{ "--tree-flex-grow": treeHeight }}>
              <button
                type="button"
                className="flex items-center justify-between px-2 font-semibold text-primary-700"
                onClick={() => {
                  if (areWrappersAvailable) {
                    setIsTreeExpanded((expanded) => !expanded);
                  }
                }}
              >
                <span className="flex items-center gap-3">
                  <i className="fa-solid fa-folder-tree"></i>Experiment tree
                </span>
                {areWrappersAvailable && (
                  <i className={cn(
                    "fa-solid fa-angle-down text-xs transition-transform duration-200",
                    expandTree && "rotate-180",
                  )} />
                )}
              </button>
              <div className={cn(
                "min-h-0 flex-1 flex-col pt-3",
                expandTree ? "flex" : "hidden",
              )}>
                <HierarchyTree
                  onNodeSelect={handleDirSelect}
                  selectedNode={selectedDir}
                  categoryTree={categoryTree}
                  isTreeFetching={isTreeFetching}
                  refetchTree={refetchTree}
                />
              </div>
            </section>
            {expandTree && areWrappersExpanded && (
              <div className="hidden lg:block">
                <DragableSeparator setIsResizing={setIsResizingSections} orientation="vertical" />
              </div>
            )}
            <section className={cn(
              "flex min-h-0 flex-col overflow-hidden rounded-lg border bg-white p-3 mt-1",
              areWrappersAvailable ? "flex" : "hidden",
              areWrappersExpanded ? "h-[50vh] lg:[flex-grow:var(--wrappers-flex-grow)] lg:basis-0" : "h-auto lg:flex-none",
            )} style={{ "--wrappers-flex-grow": 100 - treeHeight }}>
              <button
                type="button"
                className="flex items-center justify-between px-2 font-semibold text-primary-700"
                onClick={() => setAreWrappersExpanded((expanded) => !expanded)}
              >
                <span className="flex items-center gap-3">
                  <i className="fa-solid fa-layer-group"></i>Wrappers
                </span>
                <i className={cn(
                  "fa-solid fa-angle-down text-xs transition-transform duration-200",
                  areWrappersExpanded && "rotate-180",
                )} />
              </button>
              <div
                className={cn(
                  "min-h-0 flex-1 flex-col pt-3",
                  areWrappersExpanded ? "flex" : "hidden",
                )}
                onClick={(event) => {
                  if (event.target === event.currentTarget && selectedWrapper) handleWrapperSelect(null);
                }}
              >
                <WrapperList
                  wrapperTree={wrapperTree}
                  onWrapperSelect={handleWrapperSelect}
                  selectedWrapper={selectedWrapper}
                />
              </div>
            </section>
          </div>
          <div className="hidden lg:block">
            <DragableSeparator setIsResizing={setIsResizingColumns} orientation="horizontal" margin={1} />
          </div>
          <div
            className="flex min-w-0 flex-1 flex-col gap-2 lg:h-full lg:min-h-0 lg:max-h-full"
          >
            <div className="flex items-center">
              <div className="flex w-full grow">
                <div className="relative grow">
                  <input
                    className="form-input w-full rounded-lg rounded-r-none pr-9"
                    placeholder="Filter jobs by name..."
                    value={jobNameInput}
                    onChange={(e) => setJobNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleJobSearch();
                    }}
                  />
                  {jobNameInput && (
                    <button
                      type="button"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800"
                      title="Clear job name filter"
                      onClick={handleClearJobSearch}
                    >
                      <i className="fa-solid fa-xmark" />
                    </button>
                  )}
                </div>
                <button
                  className="btn btn-dark font-bold px-4 rounded-l-none border-l-0"
                  onClick={handleJobSearch}
                >
                  Filter
                </button>
              </div>
            </div>
            <div className="flex h-[50vh] flex-col overflow-hidden border rounded-lg bg-white lg:h-auto lg:flex-1">
              <div className="relative flex-1 min-h-0">
                <div
                  className={`relative h-full overflow-auto p-4 custom-scrollbar ${showPaginator ? "pb-20" : ""}`}
                >
                  <div className="sticky top-0 z-10 hidden h-0 lg:block">
                    {etaPanel}
                  </div>
                  {!selectedDir && !selectedWrapper && (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-4">
                      <i className="fa-regular fa-folder text-4xl text-primary"></i>
                      <span className="text text-gray-500">
                        Select a directory to view jobs
                      </span>
                    </div>
                  )}
                  {(selectedDir || selectedWrapper) && (
                    <>
                      {isJobsLoading ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-white">
                          <div
                            className="spinner-border dark:invert"
                            role="status"
                          ></div>
                        </div>
                      ) : (
                        <>
                          <JobList
                            jobs={jobs}
                            selection={selection}
                            onSelectionChange={setSelection}
                            tip={jobName && "You may want to remove the name filter"}
                          />
                        </>
                      )}
                    </>
                  )}
                </div>

                {showPaginator && (
                  <div
                    id="paginator"
                    className="pointer-events-none absolute bottom-4 left-0 right-0 flex justify-center items-center"
                  >
                    <div className="pointer-events-auto flex justify-center w-max rounded-xl border p-2 bg-white/50 shadow-md backdrop-blur-md">
                      <Paginator
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageClick={handlePageClick}
                        small={true}
                      />
                    </div>
                  </div>
                )}
              </div>

              {selectedDir && (
                <div className="flex shrink-0 items-center py-0.5 px-4 text-sm bg-neutral-100 border-t">
                  <p className="m-0 flex items-center gap-1">
                    {breadcrumbItems.length > 0 ? (
                      breadcrumbItems.map((item, index) => (
                        <span
                          key={`${item.value}-${index}`}
                          className="flex items-center gap-1"
                        >
                          {index > 0 && (
                            <i className="fa-solid fa-chevron-right text-xs" />
                          )}
                          {index < breadcrumbItems.length - 1 ? (
                            <button
                              type="button"
                              className="hover:underline"
                              onClick={() => handleBreadcrumbClick(item)}
                            >
                              {item.value}
                            </button>
                          ) : (
                            item.value
                          )}
                        </span>
                      ))
                    ) : "Keys"
                    }
                  </p>
                  {!isJobsLoading && jobsCountLabel}
                </div>
              )}
              {selectedWrapper && (
                <div className="flex shrink-0 items-center py-0.5 px-4 text-sm bg-neutral-100 border-t">
                  <p className="m-0 flex items-center gap-1">
                    Wrappers <i className="fa-solid fa-chevron-right text-xs" /> {selectedWrapper.name}
                  </p>
                  {!isJobsLoading && jobsCountLabel}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="lg:hidden">
        {etaPanel}
      </div>

      {selection.jobNames.size > 0 && (
        <BottomPanel
          title={
            selection.jobNames.size === 1
              ? singleSelectedJobName
              : `${selection.jobNames.size} jobs selected`
          }
          onClose={() => setSelection(createEmptySelection())}
          allowTitleCopy={selection.jobNames.size === 1}
        >
          <div className="flex flex-col gap-3">
            {selection.jobNames.size === 1 && (
              <FetchJobDetailCard
                ref={fetchJobDetailCardRef}
                expid={routeParams.expid}
                jobName={singleSelectedJobName}
                pollingInterval={activeMonitor ? POLLING_INTERVAL : 0}
              />
            )}

            <div className="flex items-center justify-center gap-3">
              <div className="font-semibold">Actions:</div>
              <button className="btn btn-primary" onClick={toggleModal}>
                Change status
              </button>
            </div>
            <ChangeStatusModal
              selectedJobs={Array.from(selection.jobNames)}
              show={showModal}
              onHide={toggleModal}
              expid={routeParams.expid}
            />
          </div>
        </BottomPanel>
      )}
      <div className="flex items-center justify-center text-sm text-gray-500 px-4 py-1.5">
        <span>
          Looking for the classic tree view? You can find it{" "}
          <Link to={`/experiment/${routeParams.expid}/tree-legacy`} className="text-primary hover:underline">
            here
          </Link>
          .
        </span>
      </div>
    </>
  );
};

export default ExperimentTree;
