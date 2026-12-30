// The music of a page is on from the start. A browser that wants a press first gets its music with the first press,
// touch or key, wherever it lands. Once someone has said stop, nothing starts it but them.

/**
 * Ties a player to the page: to its Listen button, to Space, and to being in sight. `before` runs whenever the music
 * is asked for. Answers play(mix), stop(), and show(), which keeps the button's word true and is called once a frame.
 */
export function listen(music, before = () => {}) {
  const button = document.querySelector("#listen");
  let quiet = false;
  function play(mix) {
    quiet = false;
    if (document.hidden) return;
    before();
    music.play(true, mix);
  }
  function stop() {
    quiet = true;
    music.play(false);
  }
  const toggle = () => (music.playing ? stop() : play());

  for (const kind of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(kind, (event) => {
    if (!quiet && !music.playing && event.key !== " " && !event.target.closest?.("#listen, [data-mix], a")) play();
  }, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) music.play(false); else if (!quiet) play(); });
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
  return { play, stop, show };
}
