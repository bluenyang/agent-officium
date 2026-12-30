// Runs before the first paint so that a stored dark theme does not flash.
(() => {
  let theme;
  try {
    theme = localStorage.getItem("officium-theme");
  } catch {
    // Storage can be blocked. The light theme is the default.
  }
  const dark = theme === "dark";
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();
