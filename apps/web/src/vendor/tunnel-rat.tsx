import React, { useLayoutEffect, useSyncExternalStore } from "react";

type TunnelStore = {
  current: React.ReactNode[];
  listeners: Set<() => void>;
};

function emit(store: TunnelStore) {
  for (const listener of store.listeners) listener();
}

export default function tunnel() {
  const store: TunnelStore = {
    current: [],
    listeners: new Set(),
  };

  return {
    In: ({ children }: { children?: React.ReactNode }) => {
      useLayoutEffect(() => {
        store.current = [...store.current, children];
        emit(store);
        return () => {
          store.current = store.current.filter((item) => item !== children);
          emit(store);
        };
      // Excalidraw fallback menu/sidebar nodes are static. Tracking fresh React
      // child identities here recreates the upstream tunnel-rat update loop.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return null;
    },
    Out: () => {
      const current = useSyncExternalStore(
        (listener) => {
          store.listeners.add(listener);
          return () => store.listeners.delete(listener);
        },
        () => store.current,
        () => store.current,
      );

      return <>{current}</>;
    },
  };
}
