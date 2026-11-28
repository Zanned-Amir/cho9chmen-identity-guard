import { type ReactNode, useState } from "react";

type TooltipDirection = "top" | "bottom";

interface TooltipProps {
  content: string;
  direction?: TooltipDirection;
  children: ReactNode;
}

export function Tooltip({
  content,
  direction = "top",
  children,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);

  const positionClass =
    direction === "top"
      ? "bottom-full left-1/2 -translate-x-1/2 mb-2"
      : "top-full left-1/2 -translate-x-1/2 mt-2";

  const arrowClass =
    direction === "top"
      ? "top-full left-1/2 -translate-x-1/2 border-t-primary border-x-transparent border-b-transparent border-[5px]"
      : "bottom-full left-1/2 -translate-x-1/2 border-b-primary border-x-transparent border-t-transparent border-[5px]";

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
    >
      {children}
      {visible && (
        <div className={`absolute z-50 ${positionClass}`}>
          <div className="bg-primary text-white text-xs font-sans px-3 py-2 rounded-lg whitespace-nowrap">
            {content}
          </div>
          <div className={`absolute w-0 h-0 ${arrowClass}`} />
        </div>
      )}
    </div>
  );
}
