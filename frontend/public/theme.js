// Runs before the first paint, so a saved dark mode or colour theme never flashes light first.
// The keys are those of src/development-dataworkbench/state/theme-store.ts, which takes over once the app has loaded.
try {
  if (localStorage.getItem("atlas.mode") === "dark") document.documentElement.classList.add("dark");
  var theme = localStorage.getItem("atlas.theme");
  if (theme === "forest" || theme === "plum") document.documentElement.dataset.theme = theme;
} catch (error) {
  // Storage is off: the light default stays.
}
