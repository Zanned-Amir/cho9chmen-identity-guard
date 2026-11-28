import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface PageChrome {
  /** The page's own title, shown in the top bar on a phone. */
  title: string | null;
  /** Whether this page sits under another one. Decides between the back
   * arrow and the menu button, exactly as the mobile designs do: a list
   * opens the drawer, a record goes back to the list it came from. */
  hasParent: boolean;
  /** Where "back" goes. The browser's own history when absent, which is
   * right whenever the page was reached by tapping a row. */
  parentPath: string | null;
}

interface ChromeContextValue extends PageChrome {
  setChrome: (chrome: PageChrome) => void;
}

const EMPTY: PageChrome = { title: null, hasParent: false, parentPath: null };

const ChromeContext = createContext<ChromeContextValue | null>(null);

/**
 * What the top bar should say, published by whichever page is open.
 *
 * On a desktop the page title lives on the page and the bar holds the
 * search box. A phone has room for one of those, and the designs give it
 * to the title — so the page has to tell the bar what it is called, which
 * is what this carries. Nothing else about the page is in here: this is
 * chrome, not state.
 */
export function AdminPageChromeProvider({ children }: { children: ReactNode }) {
  const [chrome, setChromeState] = useState<PageChrome>(EMPTY);

  const setChrome = useCallback((next: PageChrome) => {
    setChromeState((current) =>
      current.title === next.title &&
      current.hasParent === next.hasParent &&
      current.parentPath === next.parentPath
        ? current
        : next,
    );
  }, []);

  const value = useMemo(
    () => ({ ...chrome, setChrome }),
    [chrome, setChrome],
  );

  return (
    <ChromeContext.Provider value={value}>{children}</ChromeContext.Provider>
  );
}

export function useAdminPageChrome(): ChromeContextValue {
  return (
    useContext(ChromeContext) ?? {
      ...EMPTY,
      setChrome: () => {},
    }
  );
}

/**
 * Publishes a page's title to the top bar for as long as it is open.
 *
 * Cleared on unmount so a page that sets nothing does not inherit the
 * last one's title — which, on a back navigation, is the wrong title
 * showing over the right page.
 */
export function useSetAdminPageChrome(chrome: PageChrome) {
  const { setChrome } = useAdminPageChrome();
  const { title, hasParent, parentPath } = chrome;

  useEffect(() => {
    setChrome({ title, hasParent, parentPath });
    return () => setChrome(EMPTY);
  }, [title, hasParent, parentPath, setChrome]);
}
