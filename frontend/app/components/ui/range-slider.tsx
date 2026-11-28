import { useState } from "react";

interface RangeSliderProps {
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: [number, number];
  formatLabel?: (value: number) => string;
  onChange?: (value: [number, number]) => void;
  className?: string;
}

export function RangeSlider({
  min = 0,
  max = 2000,
  step = 10,
  defaultValue = [0, 2000],
  formatLabel = (v) => `${v} DT`,
  onChange,
  className,
}: RangeSliderProps) {
  const [range, setRange] = useState(defaultValue);

  const leftPercent = ((range[0] - min) / (max - min)) * 100;
  const rightPercent = ((range[1] - min) / (max - min)) * 100;

  function handleChange(index: 0 | 1, newValue: number) {
    const next: [number, number] = [...range];
    next[index] = newValue;
    if (index === 0 && next[0] > next[1]) next[0] = next[1];
    if (index === 1 && next[1] < next[0]) next[1] = next[0];
    setRange(next);
    onChange?.(next);
  }

  return (
    <div className={`w-full ${className ?? ""}`}>
      <div className="relative h-4 flex items-center">
        {/* Track background */}
        <div className="absolute inset-x-0 h-1 rounded-full bg-border" />
        {/* Active track */}
        <div
          className="absolute h-1 rounded-full bg-primary"
          style={{ left: `${leftPercent}%`, right: `${100 - rightPercent}%` }}
        />
        {/* Left thumb */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={range[0]}
          onChange={(e) => handleChange(0, Number(e.target.value))}
          className="absolute w-full h-4 opacity-0 cursor-pointer z-10"
        />
        {/* Right thumb */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={range[1]}
          onChange={(e) => handleChange(1, Number(e.target.value))}
          className="absolute w-full h-4 opacity-0 cursor-pointer z-20"
        />
        {/* Visual thumbs */}
        <div
          className="absolute size-4 rounded-full bg-primary pointer-events-none"
          style={{ left: `calc(${leftPercent}% - 8px)` }}
        />
        <div
          className="absolute size-4 rounded-full bg-primary pointer-events-none"
          style={{ left: `calc(${rightPercent}% - 8px)` }}
        />
      </div>
      {/* Labels */}
      <div className="flex justify-between mt-2.5">
        <span className="text-xs font-heading text-foreground-muted">
          {formatLabel(range[0])}
        </span>
        <span className="text-xs font-heading text-foreground-muted">
          {formatLabel(range[1])}
        </span>
      </div>
    </div>
  );
}
