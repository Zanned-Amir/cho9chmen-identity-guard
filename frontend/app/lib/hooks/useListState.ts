import { useCallback, useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";

/**
 * Everything a backoffice list remembers about where the reader is.
 *
 * `filters` is the only non-scalar, and it carries the same keys the
 * FilterToolbar already uses (`status`, `payment_method`…). Each one gets
 * its own query parameter under a prefix, so a filter named `page` could
 * never collide with paging.
 */
export interface ListState {
  page: number;
  pageSize: number;
  search: string;
  sort: string;
  /** The chip row above the table, where a list has one. */
  tab: string;
  filters: Record<string, string>;
}

const FILTER_PREFIX = "f.";

/**
 * Where the reader was, kept in the URL.
 *
 * The state of a list is a place, not a preference: page 3 of the active
 * products, sorted by price, is somewhere you can be sent, return to and
 * refresh into. Holding it in `useState` meant every one of those threw
 * it away — opening a product and pressing back landed on page 1 of an
 * unfiltered list, which on page 12 of a catalogue is infuriating.
 *
 * The URL is the source of truth for exactly that reason: the back
 * button, a refresh and a pasted link all work without anything else
 * being written. `sessionStorage` then covers the one case a URL cannot —
 * re-entering the list from the sidebar, which is a fresh link with no
 * parameters — and it is deliberately session, not local: carrying on
 * where you were this morning is helpful, opening a list still filtered
 * from last Tuesday is not.
 */
export function useListState(
  /** Distinguishes one list's remembered place from another's. */
  storageKey: string,
  defaults: Partial<ListState> = {},
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Keyed on the values, not on the object: every call site passes a
  // literal, so depending on its identity would rebuild this each render
  // and with it every callback below.
  const defaultsKey = JSON.stringify(defaults);
  const fallback: ListState = useMemo(
    () => ({
      page: 1,
      pageSize: 20,
      search: "",
      sort: "",
      tab: "all",
      filters: {},
      ...(JSON.parse(defaultsKey) as Partial<ListState>),
    }),
    [defaultsKey],
  );

  const sessionKey = `backoffice:list:${storageKey}`;

  /**
   * Restores the remembered query on a bare entry, once.
   *
   * Only when the URL carries nothing: a link with parameters, or a back
   * navigation, is already an answer about where to be and must not be
   * overruled by what the reader happened to look at earlier.
   */
  const restored = useRef(false);
  // True while a restore navigation is on its way. The bare URL is still
  // showing during that tick, and it must not be mistaken for the reader
  // having gone back to the defaults.
  const restoring = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (searchParams.toString()) return;

    try {
      const remembered = window.sessionStorage.getItem(sessionKey);
      if (!remembered) return;
      restoring.current = true;
      // replace, not push: the bare URL was never a place the reader
      // chose, so pressing back should leave the list rather than return
      // to an unfiltered version of it.
      navigate(`${location.pathname}?${remembered}`, { replace: true });
    } catch {
      // Private window, blocked storage. The defaults are a fine answer.
    }
  }, [navigate, location.pathname, searchParams, sessionKey]);

  // Written on every change rather than on leaving: there is no reliable
  // moment a route is left, and this is cheap.
  //
  // A bare URL clears the memory as well as a full one sets it. It used
  // to be skipped, so going back to the defaults — clearing every filter,
  // or clicking the section in the sidebar again — left the old view
  // saved, and the next visit brought it straight back. There was no way
  // to make a list forget.
  useEffect(() => {
    const query = searchParams.toString();
    try {
      if (query) {
        restoring.current = false;
        window.sessionStorage.setItem(sessionKey, query);
      } else if (!restoring.current) {
        window.sessionStorage.removeItem(sessionKey);
      }
    } catch {
      // As above.
    }
  }, [searchParams, sessionKey]);

  const state: ListState = useMemo(() => {
    const filters: Record<string, string> = {};
    for (const [key, value] of searchParams.entries()) {
      if (key.startsWith(FILTER_PREFIX)) {
        filters[key.slice(FILTER_PREFIX.length)] = value;
      }
    }

    const page = Number(searchParams.get("page"));
    const pageSize = Number(searchParams.get("taille"));

    return {
      page: Number.isFinite(page) && page > 0 ? page : fallback.page,
      pageSize:
        Number.isFinite(pageSize) && pageSize > 0 ? pageSize : fallback.pageSize,
      search: searchParams.get("q") ?? fallback.search,
      sort: searchParams.get("tri") ?? fallback.sort,
      tab: searchParams.get("onglet") ?? fallback.tab,
      filters: Object.keys(filters).length ? filters : fallback.filters,
    };
  }, [searchParams, fallback]);

  const write = useCallback(
    (patch: Partial<ListState>, options: { replace?: boolean } = {}) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);

          const put = (key: string, value: string, fallbackValue: string) => {
            // A value equal to the default is absent, not written: a URL
            // should say what is unusual about this view, not restate
            // every setting the page already has.
            if (value === fallbackValue) next.delete(key);
            else next.set(key, value);
          };

          if (patch.page !== undefined) {
            put("page", String(patch.page), String(fallback.page));
          }
          if (patch.pageSize !== undefined) {
            put("taille", String(patch.pageSize), String(fallback.pageSize));
          }
          if (patch.search !== undefined) put("q", patch.search, fallback.search);
          if (patch.sort !== undefined) put("tri", patch.sort, fallback.sort);
          if (patch.tab !== undefined) put("onglet", patch.tab, fallback.tab);

          if (patch.filters !== undefined) {
            for (const key of [...next.keys()]) {
              if (key.startsWith(FILTER_PREFIX)) next.delete(key);
            }
            for (const [key, value] of Object.entries(patch.filters)) {
              if (value && value !== "all") {
                next.set(`${FILTER_PREFIX}${key}`, value);
              }
            }
          }

          return next;
        },
        { replace: options.replace },
      );
    },
    [setSearchParams, fallback],
  );

  /**
   * Anything but the page number sends the reader back to the first one.
   *
   * Page 7 of a filtered list rarely exists once the filter changes, and
   * landing on an empty page reads as "no results" for a search that has
   * plenty.
   */
  const set = useCallback(
    (patch: Partial<ListState>) => {
      const keepsPage = Object.keys(patch).every((key) => key === "page");
      write(keepsPage ? patch : { ...patch, page: 1 });
    },
    [write],
  );

  /**
   * For search-as-you-type. Ten keystrokes should leave one history entry,
   * not ten for the reader to press back through.
   */
  const setTyped = useCallback(
    (search: string) => write({ search, page: 1 }, { replace: true }),
    [write],
  );

  /**
   * Whether the reader is looking at anything but the defaults.
   *
   * What decides if "Réinitialiser" is offered: a button that does nothing
   * when pressed is noise, and one missing when a stale filter is hiding
   * rows is how someone concludes the data is gone.
   */
  const isDefault = searchParams.toString() === "";

  /**
   * Back to the list as it is with nothing chosen.
   *
   * Pushed rather than replaced, so the back button still returns to the
   * filtered view — resetting is a step the reader may want to undo. The
   * memory is cleared by the effect above when the bare URL lands.
   */
  const reset = useCallback(() => {
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  return { state, set, setTyped, isDefault, reset };
}
