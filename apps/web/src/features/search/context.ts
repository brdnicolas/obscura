import { createContext, useContext } from 'react';

/** Opens the ⌘K search overlay, from any screen (provided by the app shell). */
export const SearchContext = createContext<() => void>(() => undefined);

export function useOpenSearch() {
  return useContext(SearchContext);
}
