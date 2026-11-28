import { cn } from "@/lib/utils";

interface ThresholdRangeProps {
  warn: number;
  block: number;
  onChange: (next: { warn: number; block: number }) => void;
  disabled?: boolean;
}

// Native range inputs stacked on one track: only their thumbs take pointer events.
const THUMB =
  "pointer-events-none absolute inset-x-0 top-1/2 h-0 w-full -translate-y-1/2 appearance-none bg-transparent " +
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:cursor-grab " +
  "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 " +
  "[&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-md " +
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:cursor-grab " +
  "[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white " +
  "[&::-moz-range-thumb]:bg-primary focus-visible:outline-none " +
  "focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-navy-100";

/** Risk score 0–100 split in three zones: allow, warn from `warn`, block from `block`. */
export function ThresholdRange({ warn, block, onChange, disabled }: ThresholdRangeProps) {
  const setWarn = (value: number) => onChange({ warn: Math.min(value, block - 1), block });
  const setBlock = (value: number) => onChange({ warn, block: Math.max(value, warn + 1) });

  return (
    <div className={cn("flex flex-col gap-4", disabled && "opacity-60")}>
      <div className="relative h-8">
        <div className="absolute inset-x-0 top-1/2 flex h-2 -translate-y-1/2 overflow-hidden rounded-full">
          <span className="bg-success" style={{ width: `${warn}%` }} />
          <span className="bg-warning" style={{ width: `${block - warn}%` }} />
          <span className="flex-1 bg-error" />
        </div>
        <input
          type="range"
          min={1}
          max={99}
          value={warn}
          disabled={disabled}
          onChange={(e) => setWarn(Number(e.target.value))}
          aria-label="Avertir à partir de"
          className={cn(THUMB, "z-10")}
        />
        <input
          type="range"
          min={2}
          max={100}
          value={block}
          disabled={disabled}
          onChange={(e) => setBlock(Number(e.target.value))}
          aria-label="Bloquer à partir de"
          className={cn(THUMB, "z-20")}
        />
      </div>

      <div className="grid grid-cols-3 gap-2 text-body-sm">
        <div className="rounded-xl bg-green-50 px-3 py-2">
          <p className="text-label text-green-700">Autoriser</p>
          <p className="text-foreground-secondary">0 – {warn - 1}</p>
        </div>
        <div className="rounded-xl bg-amber-50 px-3 py-2">
          <p className="text-label text-amber-700">Avertir</p>
          <p className="text-foreground-secondary">
            {warn} – {block - 1}
          </p>
        </div>
        <div className="rounded-xl bg-red-50 px-3 py-2">
          <p className="text-label text-red-700">Bloquer</p>
          <p className="text-foreground-secondary">{block} – 100</p>
        </div>
      </div>
    </div>
  );
}
