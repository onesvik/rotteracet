// GM and TV side by side, for checking the UI from another device while building.
export function DevApp() {
  return (
    <main className="dev">
      <iframe title="Game master" src="#/gm" />
      <iframe title="TV" src="#/tv" />
    </main>
  );
}
