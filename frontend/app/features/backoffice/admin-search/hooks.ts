import { useMemo } from "react";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { matchesSearch, normalizeForSearch } from "@/lib/utils";
import {
  ADMIN_SEARCH_ENTRIES,
  ADMIN_SEARCH_SUGGESTIONS,
  type AdminSearchArea,
  type AdminSearchEntry,
} from "./constants";

/** Entries this role can actually open. An array of resources means any one
 * of them is enough, the same way the sidebar reads its own grants. */
export function useVisibleAdminSearchEntries(area: AdminSearchArea): AdminSearchEntry[] {
  const ability = useAppAbility();

  return useMemo(
    () =>
      ADMIN_SEARCH_ENTRIES[area].filter((entry) => {
        if (!entry.permission) return true;
        const { action, resource } = entry.permission;
        const resources = Array.isArray(resource) ? resource : [resource];
        return resources.some((item) => ability.can(action, item));
      }),
    [ability, area],
  );
}

/**
 * Best matches first: a label that starts with what was typed, then one
 * that contains every word of it, then a match found only in the keywords
 * or the section name. Someone typing "com" wants Commandes above
 * "Configuration de la recherche", which also contains those letters.
 */
function scoreEntry(entry: AdminSearchEntry, query: string): number | null {
  const label = normalizeForSearch(entry.label);
  const normalizedQuery = normalizeForSearch(query);

  if (label.startsWith(normalizedQuery)) return 0;
  if (matchesSearch(query, entry.label)) return 1;
  if (matchesSearch(query, entry.section, ...(entry.keywords ?? []))) return 2;
  return null;
}

export interface AdminSearchGroup {
  section: string;
  entries: AdminSearchEntry[];
}

export function useAdminSearchResults(query: string, area: AdminSearchArea): {
  groups: AdminSearchGroup[];
  flat: AdminSearchEntry[];
  isSuggesting: boolean;
} {
  const visible = useVisibleAdminSearchEntries(area);

  return useMemo(() => {
    const trimmed = query.trim();
    const isSuggesting = trimmed.length === 0;

    if (isSuggesting) {
      // Suggestion order follows the list, not the index, so the most used
      // destinations stay on top.
      const entries = ADMIN_SEARCH_SUGGESTIONS[area].map((to) =>
        visible.find((entry) => entry.to === to),
      ).filter((entry): entry is AdminSearchEntry => Boolean(entry));

      return {
        groups: entries.length ? [{ section: "Suggestions", entries }] : [],
        flat: entries,
        isSuggesting,
      };
    }

    const scored = visible
      .map((entry) => ({ entry, score: scoreEntry(entry, trimmed) }))
      .filter(
        (row): row is { entry: AdminSearchEntry; score: number } =>
          row.score !== null,
      );

    // Grouped by section, but the sections themselves are ordered by their
    // best hit, so the heading holding the closest match comes first,
    // rather than whichever section happens to sit highest in the index.
    const bySection = new Map<string, { entry: AdminSearchEntry; score: number }[]>();
    for (const row of scored) {
      const rows = bySection.get(row.entry.section);
      if (rows) rows.push(row);
      else bySection.set(row.entry.section, [row]);
    }

    const groups: AdminSearchGroup[] = [...bySection.entries()]
      .map(([section, rows]) => ({
        section,
        rows: [...rows].sort((a, b) => a.score - b.score),
      }))
      .sort((a, b) => a.rows[0].score - b.rows[0].score)
      .map(({ section, rows }) => ({
        section,
        entries: rows.map((row) => row.entry),
      }));

    return {
      groups,
      flat: groups.flatMap((group) => group.entries),
      isSuggesting,
    };
  }, [query, visible, area]);
}
