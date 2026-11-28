import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { CornerDownLeft, Plus, SearchX } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { SearchIcon } from "@/assets/svg";
import { cn } from "@/lib/utils";
import {
  ADMIN_SEARCH_FALLBACK_ICON,
  ADMIN_SEARCH_SECTION_ICONS,
  type AdminSearchArea,
} from "../constants";
import { useAdminSearchResults } from "../hooks";

interface AdminSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  area?: AdminSearchArea;
}

/**
 * "Rechercher dans l'admin": type a few letters, hit Enter, land on the
 * page. Every destination is permission-filtered (see the index in
 * ../constants), so what it offers is what this role can actually open.
 */
export function AdminSearchDialog({
  open,
  onOpenChange,
  area = "backoffice",
}: AdminSearchDialogProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const { groups, flat } = useAdminSearchResults(query, area);

  // Reopening should start clean rather than on the last search and its
  // stale highlight. Adjusted during render rather than in an effect
  // (React's own documented pattern for "reset state when a prop
  // changes"), so it also covers the Ctrl+K close, which never goes
  // through this dialog's own onOpenChange.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setQuery("");
      setActiveIndex(0);
    }
  }

  // Keeps the highlighted row in view when it is reached with the keyboard
  // rather than the mouse.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function go(to: string) {
    onOpenChange(false);
    navigate(to);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (flat.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % flat.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + flat.length) % flat.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const entry = flat[activeIndex];
      if (entry) go(entry.to);
    }
  }

  // Where each group starts in `flat`, so a row's highlight index matches
  // the order the arrow keys walk.
  const groupOffsets = groups.reduce<number[]>((offsets, group, index) => {
    offsets.push(
      index === 0 ? 0 : offsets[index - 1] + groups[index - 1].entries.length,
    );
    return offsets;
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        // A navy wash rather than the default near-transparent one: this
        // takes over the screen, and the page behind it should read as put
        // away rather than as merely greyed.
        overlayClassName="bg-primary/20 supports-backdrop-filter:backdrop-blur-sm"
        // Sits high rather than centred: the list grows downwards as it
        // fills, and a centred box would slide under the cursor while
        // someone is still typing.
        className="top-[12%] max-w-[calc(100%-2rem)] translate-y-0 gap-0 overflow-hidden rounded-2xl p-0 shadow-2xl ring-foreground/5 sm:max-w-lg"
        onKeyDown={handleKeyDown}
      >
        <DialogTitle className="sr-only">Rechercher</DialogTitle>

        <div className="flex items-center gap-2.5 border-b border-border-subtle px-3.5 py-3">
          <Icon size="sm">
            <SearchIcon className="size-full text-foreground-muted" />
          </Icon>
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              // The list moves under the highlight as it filters, so the
              // highlight goes back to the top match rather than pointing
              // at whatever row now sits at that index.
              setActiveIndex(0);
            }}
            placeholder={area === "org" ? "Protection, sites interdits, alertes, inscription…" : "Entreprises, marques, signalements, rôles…"}
            className="w-full bg-transparent text-body-sm text-foreground outline-none placeholder:text-foreground-muted"
          />
          <kbd className="hidden shrink-0 rounded border border-border bg-background-subtle px-1.5 py-0.5 text-caption text-foreground-muted sm:block">
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[60vh] overflow-y-auto pb-1.5">
          {flat.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
              <SearchX className="size-6 text-foreground-muted" />
              <p className="text-body-sm text-foreground">
                Aucune page ne correspond à « {query.trim()} ».
              </p>
              <p className="text-caption text-foreground-secondary">
                Essayez le nom de la section (marques, entreprises, alertes) ou une
                partie seulement du mot.
              </p>
            </div>
          ) : (
            groups.map((group, groupIndex) => (
              <div key={group.section} className="px-1.5 pb-1">
                <p className="px-2.5 pt-2 pb-1 text-caption text-foreground-muted">
                  {group.section}
                </p>

                {group.entries.map((entry, entryIndex) => {
                  const index = groupOffsets[groupIndex] + entryIndex;
                  const isActive = index === activeIndex;

                  const SectionIcon = entry.isAction
                    ? Plus
                    : (ADMIN_SEARCH_SECTION_ICONS[entry.section] ??
                      ADMIN_SEARCH_FALLBACK_ICON);

                  return (
                    <button
                      key={entry.to}
                      type="button"
                      data-index={index}
                      onMouseMove={() => setActiveIndex(index)}
                      onClick={() => go(entry.to)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors",
                        isActive ? "bg-background-subtle" : "bg-transparent",
                      )}
                    >
                      <SectionIcon
                        className={cn(
                          "size-4 shrink-0",
                          entry.isAction
                            ? "text-accent-text"
                            : "text-foreground-muted",
                        )}
                      />

                      <span className="min-w-0 flex-1 truncate text-body-sm text-foreground">
                        {entry.label}
                      </span>

                      {/* Kept in the layout at zero opacity rather than
                          mounted on the active row, so the label never
                          shifts as the highlight moves down the list. */}
                      <CornerDownLeft
                        className={cn(
                          "size-3.5 shrink-0 text-foreground-muted transition-opacity",
                          isActive ? "opacity-100" : "opacity-0",
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {flat.length > 0 && (
          <div className="flex items-center gap-3 border-t border-border-subtle px-3.5 py-2 text-caption text-foreground-muted">
            <span>↑ ↓ naviguer</span>
            <span>↵ ouvrir</span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
