import { secondsToDelta } from "../components/context/utils";
import { cn, getStatusBadgeStyle } from "../services/utils";
import { calcRunTime } from "../services/utils";

/**
 * @typedef {Object} Job
 * @property {string} name - Unique name of the job.
 * @property {string} [status] - Current status of the job.
 * @property {number} [submit] - Unix timestamp of the job submission time.
 * @property {number} [start] - Unix timestamp of the job start time.
 * @property {number} [finish] - Unix timestamp of the job finish time.
 */

/**
 * @typedef {Object} JobSelection
 * @property {Set<string>} jobNames - Names of the selected jobs.
 * @property {string|null} lastClickedJob - Name of the last clicked job for range selection.
 */

const JobTimes = ({ submit, start, finish }) => {
  if (!submit || !start || !finish) return null;

  const waitTime = secondsToDelta(calcRunTime(submit, start));
  const runTime = secondsToDelta(calcRunTime(start, finish));

  return (
    <span className="text-gray-500 whitespace-nowrap">
      ~ ( <span title="Queue Time">{waitTime}</span> ) + <span title="Execution Time">{runTime}</span>
    </span>
  );
};

const JobListItem = ({ job, isSelected, onClick }) => {
  return (
    <li
      className="flex items-center gap-3 mx-6 w-fit"
      onClick={(event) => {
        event.stopPropagation();
        onClick(job.name, event);
      }}
    >
      <i className="fa-regular fa-circle text-primary" />
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "px-1 py-[1px] hover:bg-gray-100 rounded cursor-pointer select-none",
            isSelected && "bg-blue-100 hover:bg-blue-200"
          )}
        >
          {job.name}
        </div>
        {job.status && (
          <span className={cn("badge", getStatusBadgeStyle(job.status.toUpperCase()))}>{job.status}</span>
        )}
      </div>
      <JobTimes submit={job.submit} start={job.start} finish={job.finish} />
    </li>
  );
};

/**
 * Renders the jobs displayed in the quick view and handles selection.
 *
 * @param {Object} props - Component properties.
 * @param {Job[]} props.jobs - Jobs to display.
 * @param {JobSelection} props.selection - Current selection state.
 * @param {(selection: JobSelection) => void} props.onSelectionChange -
 *   Callback invoked when the selection changes.
 * @param {string} props.tip - A tip to display to the user.
 * @returns {JSX.Element} The job list or an empty-list message.
 */
const JobList = ({ jobs, selection, onSelectionChange, tip }) => {
  if (!Array.isArray(jobs) || jobs.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-4">
        <i className="fa-regular fa-face-frown text-4xl text-primary"></i>
        <span className="text text-gray-500">No jobs found</span>
        {tip && (
          <div className="alert bg-primary-500 text-white border-0 font-semibold py-2 px-3 ">
            <i className="fa-solid fa-circle-info me-2"></i>
            {tip}
          </div>
        )}
      </div>
    );
  }

  /**
   * Handles a click on a job according to the modifier keys pressed.
   *
   * A regular click replaces the current selection, Ctrl/Cmd-click toggles
   * the clicked job, and Shift-click adds the range between the last clicked
   * job (or the first job if there is none on this page) and the clicked one.
   *
   * @param {string} jobName - Name of the clicked job.
   * @param {Object} event - Click event.
   */
  const handleJobClick = (jobName, event) => {
    const index = jobs.findIndex((job) => job.name === jobName);
    const anchorIndex = Math.max(
      0,
      jobs.findIndex((job) => job.name === selection.lastClickedJob),
    );
    let newSelected = new Set(selection.jobNames);

    if (event.shiftKey) {
      const start = Math.min(anchorIndex, index);
      const end = Math.max(anchorIndex, index);
      jobs.slice(start, end + 1).forEach((job) => newSelected.add(job.name));
    } else if (event.ctrlKey || event.metaKey) {
      if (newSelected.has(jobName)) newSelected.delete(jobName);
      else newSelected.add(jobName);
    } else {
      newSelected = new Set([jobName]);
    }

    onSelectionChange({
      jobNames: newSelected,
      lastClickedJob: jobName
    });
  };

  return (
    <ul
      className="text-sm flex flex-col gap-[0.3rem] py-1 font-thin text-neutral-800 font-helvetica"
      onClick={() => {
        if (selection.jobNames.size > 0) {
          onSelectionChange({ jobNames: new Set(), lastClickedJob: null });
        }
      }}
    >
      {jobs.map((job) =>
        <JobListItem
          key={job.name}
          job={job}
          isSelected={selection.jobNames.has(job.name)}
          onClick={handleJobClick}
        />
      )}
    </ul>
  );
};

export default JobList;
