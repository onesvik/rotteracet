import { useSyncExternalStore } from "react";
import { DevApp } from "./dev/DevApp";
import { GmApp } from "./gm/GmApp";
import { MenuApp } from "./tv/MenuApp";
import { TvApp } from "./tv/TvApp";

// Hash routes (#/gm, #/tv, #/menu, #/dev): GitHub Pages has no SPA fallback, so path routes
// would 404 on reload.
function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
  };
}

function useRoute() {
  return useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#\/?/, ""));
}

export function App() {
  const route = useRoute();
  switch (route) {
    case "gm":
      return <GmApp />;
    case "tv":
      return <TvApp />;
    case "menu":
      return <MenuApp />;
    case "dev":
      return <DevApp />;
    default:
      return <Home />;
  }
}

function Home() {
  return (
    <main className="home">
      <h1>🐀 Rotteracet</h1>
      <nav>
        <a href="#/gm">Game master</a>
        <a href="#/tv">TV</a>
        <a href="#/menu">Menu</a>
        <a href="#/dev">Dev view</a>
      </nav>
    </main>
  );
}
