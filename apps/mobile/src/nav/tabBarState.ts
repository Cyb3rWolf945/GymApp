import { createContext, useContext } from 'react';

/** How much room the tab bar takes under a screen's content (0 outside the phone tabs). */
export const TabBarInsetContext = createContext(0);
export const useTabBarInset = (): number => useContext(TabBarInsetContext);
