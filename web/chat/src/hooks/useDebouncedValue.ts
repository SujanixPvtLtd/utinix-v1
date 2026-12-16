import { useEffect, useState } from "react";

export const useDebouncedValue = <T>(value: T, ms = 150): T => {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(value); }, ms);
    return () => { clearTimeout(t); };
  }, [value, ms]);
  return debounced;
};
