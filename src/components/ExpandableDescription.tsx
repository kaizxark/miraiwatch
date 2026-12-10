"use client";

import { useId, useState, type CSSProperties } from "react";

interface ExpandableDescriptionProps {
  text: string;
  className?: string;
  collapsedLines?: number;
}

export default function ExpandableDescription({
  text,
  className = "",
  collapsedLines = 4,
}: ExpandableDescriptionProps) {
  const [expanded, setExpanded] = useState(false);
  const descriptionId = useId();
  const shouldShowToggle = text.trim().length > 220;

  return (
    <div className={className}>
      <p
        id={descriptionId}
        className={expanded || !shouldShowToggle ? "anime-description" : "anime-description is-collapsed"}
        style={{ "--description-lines": collapsedLines } as CSSProperties}
      >
        {text}
      </p>
      {shouldShowToggle && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls={descriptionId}
          className="anime-description-toggle"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
