import { createContext, useContext, useEffect } from 'react';

/** The screen's bar listens here for the title of the large heading on the page, to show it small when the page scrolls. */
export const ScreenTitleContext = createContext<(title: string | null) => void>(() => {});

/** Called by the large page title (`PageHeader`): the enclosing `Screen` shows the same text in its bar once the page scrolls. */
export function useScreenTitle(title: string): void {
  const set = useContext(ScreenTitleContext);
  useEffect(() => {
    set(title);
    return () => set(null);
  }, [title, set]);
}
