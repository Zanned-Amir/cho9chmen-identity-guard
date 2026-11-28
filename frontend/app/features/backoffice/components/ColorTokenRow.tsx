import { useState } from "react";
import { ColorSwatch, Input } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface ColorTokenRowProps {
  tokenName: string;
  color: string;
  description?: string;
  onColorChange?: (hex: string) => void;
  className?: string;
}

export function ColorTokenRow({
  tokenName,
  color,
  description,
  onColorChange,
  className,
}: ColorTokenRowProps) {
  const [hex, setHex] = useState(color);

  return (
    <div
      className={cn(
        "flex w-full items-center gap-4 border-b border-border py-5 last:border-b-0",
        className,
      )}
    >
      <ColorSwatch color={color} className="pointer-events-none shrink-0" />

      <p className="text-body text-foreground">{tokenName}</p>

      <div className="flex-1" />

      <Input
        value={hex}
        onChange={(event) => {
          setHex(event.target.value);
          onColorChange?.(event.target.value);
        }}
        className="w-30 shrink-0 text-center"
      />

      {description && (
        <p className="w-40 shrink-0 text-caption text-foreground-muted">
          {description}
        </p>
      )}
    </div>
  );
}
