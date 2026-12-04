import { cn } from "../../services/utils";

const HIGHLIGHTED_STATUSES = ["RUNNING", "QUEUING", "FAILED"];

/**
 * Renders the status badges for a set of status counters.
 *
 * Shows a "completed / total" badge when there are any items, followed by one
 * badge per HIGHLIGHTED_STATUSES with a non-zero count.
 *
 * @param {Object} props Component properties.
 * @param {Object<string, number>} [props.counters={}] Status names mapped to their counts.
 *
 * @returns {JSX.Element} The status badges container.
 */
const StatusBadges = ({ counters = {} }) => {
    const total = Object.values(counters).reduce((acc, count) => acc + count, 0);
    const completed = counters.COMPLETED || 0;

    return (
        <div className="flex items-center gap-1 ml-2">
            {total > 0 && (
                <span className={cn(
                    "badge text-[0.7rem] text-nowrap",
                    completed === total ? "badge-status-completed" : "badge-status-not-completed",
                )}>
                    {completed} / {total} COMPLETED
                </span>
            )}
            {HIGHLIGHTED_STATUSES.map((status) => counters[status] > 0 && (
                <span key={status} className={`badge badge-status-${status.toLowerCase()} text-[0.7rem] text-nowrap`}>
                    {counters[status]} {status}
                </span>
            ))}
        </div>
    );
};

export default StatusBadges;
