import assert from "node:assert/strict";
import { test } from "node:test";
import { listen } from "../src/listen.js";

/** A page with a Listen button, and a player, its own or the one it is lent, whose sound the browser holds back until `free`. */
function page(free = true, lent) {
  const button = Object.assign(new EventTarget(), { textContent: "Listen" }), window = new EventTarget(), asked = [];
  globalThis.document = Object.assign(new EventTarget(), { hidden: false, querySelector: () => button });
  globalThis.addEventListener = window.addEventListener.bind(window);
  const music = lent ?? { on: false, get playing() { return this.on && free; }, play(on, mix) { this.on = on; asked.push(on ? (mix ?? "on") : "off"); } };
  const press = (kind, more = {}) => window.dispatchEvent(Object.assign(new Event(kind, { cancelable: true }), more));
  const hide = (hidden) => { document.hidden = hidden; document.dispatchEvent(new Event("visibilitychange")); };
  return { music, asked, press, hide, button, allow: () => { free = true; }, ...listen(music) };
}

test("music the browser holds back is asked for again with the first press", () => {
  const { music, asked, press, play, allow, show, button } = page(false);
  play("dub");
  assert.equal(music.playing, false);
  allow();
  music.on = false; // the first asking came to nothing
  press("pointerdown");
  assert.deepEqual(asked, ["dub", "on"]);
  press("pointerup");
  press("click");
  assert.equal(asked.length, 2, "once it plays, a press asks for nothing");
  show();
  assert.equal(button.textContent, "Stop");
});

test("after a stop only the button, Space or another band starts the music", () => {
  const { music, press, hide, play, button, show } = page();
  play();
  button.dispatchEvent(new Event("click"));
  assert.equal(music.playing, false);
  for (const kind of ["pointerdown", "pointerup", "touchend", "click"]) press(kind);
  press("keydown", { key: "a" });
  hide(true);
  hide(false);
  assert.equal(music.playing, false, "a press elsewhere or a return to the tab leaves it off");
  show();
  assert.equal(button.textContent, "Listen");
  press("keydown", { key: " " });
  assert.equal(music.playing, true);
  press("keydown", { key: " ", repeat: true });
  assert.equal(music.playing, true, "a held Space does not flicker");
  press("keydown", { key: " " });
  assert.equal(music.playing, false);
  play("acid");
  assert.equal(music.playing, true);
});

test("the music plays on behind another tab, and a page opened there waits until it is seen", () => {
  const seen = page();
  seen.begin();
  seen.hide(true);
  assert.equal(seen.music.playing, true);
  seen.hide(false);
  assert.deepEqual(seen.asked, ["on"], "coming back asks for nothing");

  const behind = page();
  behind.hide(true);
  behind.play("dub");
  assert.equal(behind.music.playing, false);
  behind.hide(false);
  assert.equal(behind.music.playing, true);
});

test("the next page neither breaks the music off nor starts what was stopped", () => {
  const first = page();
  first.play("dub");
  const next = page(true, first.music);
  next.hide(true);
  next.begin();
  assert.equal(next.music.playing, true, "even when it opens out of sight");
  next.stop();
  const last = page(true, first.music);
  last.begin();
  last.press("pointerdown");
  assert.equal(last.music.playing, false);
  last.button.dispatchEvent(new Event("click"));
  assert.equal(last.music.playing, true);
});
