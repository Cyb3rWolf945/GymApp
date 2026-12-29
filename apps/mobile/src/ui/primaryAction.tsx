import { type ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { createPrimaryRegistry } from './primaryActionLogic';

type Registry = ReturnType<typeof createPrimaryRegistry>;
const PrimaryContext = createContext<Registry | null>(null);

/** One screen or sheet. In development a second lime button inside it is reported in the console. */
export function PrimaryScope({ children }: { children: ReactNode }) {
  const [registry] = useState(() => createPrimaryRegistry((labels) => console.warn(`Only one primary (lime) button per screen. Shown: ${labels.join(', ')}. Use variant="secondary" or "tinted".`)));
  return <PrimaryContext.Provider value={registry}>{children}</PrimaryContext.Provider>;
}

export function usePrimaryAction(primary: boolean, label: string) {
  const registry = useContext(PrimaryContext);
  useEffect(() => {
    if (!__DEV__ || !primary || !registry) return;
    return registry.add(label);
  }, [registry, primary, label]);
}
