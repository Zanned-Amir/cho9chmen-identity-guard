import { ChevronDownIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

interface ChipDropdownProps {
  label: string;
  children: ReactNode;
}

export function ChipDropdown({ label, children }: ChipDropdownProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen(!open)}
        className="px-3 py-1.5 rounded-full bg-gray-900 text-white text-sm flex items-center gap-1"
      >
        {label}
        <ChevronDownIcon className="w-3 h-3" />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-2 bg-white rounded-xl shadow-lg border p-2 min-w-[200px] z-10">
          {children}
        </div>
      )}
    </div>
  );
}
