/**
 * Draggable separator that the user can press and drag to resize
 * adjacent panels. The separator fades in when hovered or active.
 *
 * @param {Object} props - Component props.
 * @param {function(boolean): void} props.setIsResizing - State setter from the
 *   parent layout used to flag that a resize is in progress.
 * @param {'vertical' | 'horizontal'} props.orientation - The axis of the
 *   separator / direction of the resize:
 *   - 'vertical' renders a full-width, 1px-tall horizontal divider.
 *   - 'horizontal' renders a full-height, 1px-wide vertical divider.
 * @param {number} [props.margin=0] - Tailwind margin value applied around the
 *   separator (`my-<margin>` for vertical, `mx-<margin>` for horizontal).
 * @returns {JSX.Element} The draggable separator.
 */
const DragableSeparator = ({ setIsResizing, orientation, margin }) => {
    if (orientation !== "vertical" && orientation !== "horizontal") {
        throw new Error("Invalid orientation. Must be 'vertical' or 'horizontal'.");
    }

    let cursorClass, height, width, padding;
    if (orientation === "vertical") {
        cursorClass = "cursor-row-resize";
        height = 1;
        width = "full";
        padding = "py-1";
        margin = "my-" + (margin || 0);
    } else {
        cursorClass = "cursor-col-resize";
        height = "full";
        width = 1;
        padding = "px-1";
        margin = "mx-" + (margin || 0);
    }

    return (
        <div
            role="separator"
            title="Drag to resize"
            className={`relative h-${height} w-${width} ${cursorClass} ${margin} ${padding} opacity-0 transition-opacity hover:opacity-100 active:opacity-100 bg-[radial-gradient(circle,#9ca3af_1px,transparent_1px)] [background-size:4px_4px]`}
            onMouseDown={(event) => {
                event.preventDefault();
                setIsResizing(true);
            }}
        />
    );
};

export default DragableSeparator;
