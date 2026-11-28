import { forwardRef, type InputHTMLAttributes } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  containerClassName?: string;
}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(
  (
    {
      className,
      containerClassName,
      placeholder = "Que recherchez-vous ?",
      ...props
    },
    ref,
  ) => {
    return (
      <div className={cn("relative flex w-full items-center", containerClassName)}>
        <Search className="pointer-events-none absolute left-3.5 size-4.5 text-foreground-muted" />
        <input
          ref={ref}
          type="search"
          placeholder={placeholder}
          className={cn(
            "h-12 w-full rounded-xl border border-border bg-white pl-11 pr-4 font-sans text-body-sm text-foreground outline-none transition-colors placeholder:text-foreground-secondary focus:border-primary",
            className,
          )}
          {...props}
        />
      </div>
    );
  },
);
SearchField.displayName = "SearchField";
