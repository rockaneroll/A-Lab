// The music is on from the start, and it goes on from page to page and behind other tabs. A browser that wants a press
// first gets its music with the first press, touch or key, wherever it lands. Once someone has said stop, nothing
// starts it but them.

/**
 * Ties the player to a page: to its Listen button and to Space. `before` runs whenever the music is asked for.
 * Answers play(mix), stop(), begin(), which plays unless someone has said stop, and show(), which keeps the button's
 * word true and is called once a frame.
 */
export function listen(music, before = () => {}) {
  const button = document.querySelector("#listen");
  function play(mix) {
    music.quiet = false;
    before();
    music.play(music.playing || !document.hidden, mix); // a page opened behind another waits until it is seen
  }
  function stop() {
    music.quiet = true;
    music.play(false);
  }
  const begin = () => { if (!music.quiet) play(); };
  const toggle = () => (music.playing ? stop() : play());

  for (const kind of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(kind, (event) => {
    if (!music.playing && event.key !== " " && !event.target.closest?.("#listen, #tone, [data-mix], a")) begin();
  }, true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !music.playing) begin(); });
  button.addEventListener("click", toggle);
  addEventListener("keydown", (event) => {
    if (event.key !== " " || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.("button, a")) return;
    event.preventDefault();
    if (!event.repeat) toggle();
  });

  function show() {
    const word = music.playing ? "Stop" : "Listen";
    if (button.textContent !== word) button.textContent = word;
  }
  return { play, stop, begin, show };
}
