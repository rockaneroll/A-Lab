// Marcus Aurelius, Meditations, one passage a book. George Long's translation
// (1862, public domain), word for word, without his editorial brackets.
export const passages = [
  { source: "I. 5", text: "from him too I learned endurance of labor, and to want little, and to work with my own hands" },
  { source: "II. 17", text: "Of human life the time is a point, and the substance is in a flux" },
  { source: "III. 10", text: "Short then is the time which every man lives; and small the nook of the earth where he lives" },
  { source: "IV. 43", text: "Time is like a river made up of the events which happen, and a violent stream; for as soon as a thing has been seen, it is carried away, and another comes in its place, and this will be carried away too." },
  { source: "V. 23", text: "Often think of the rapidity with which things pass by and disappear" },
  { source: "VI. 15", text: "Some things are hurrying into existence, and others are hurrying out of it" },
  { source: "VII. 21", text: "Near is thy forgetfulness of all things; and near the forgetfulness of thee by all." },
  { source: "VIII. 33", text: "Receive without arrogance; and be ready to let it go." },
  { source: "IX. 19", text: "All things are changing: and thou thyself art in continuous mutation" },
  { source: "X. 16", text: "No longer talk at all about the kind of man that a good man ought to be, but be such." },
  { source: "XI. 7", text: "there is not another condition of life so well suited for philosophizing as this in which thou now happenest to be" },
  { source: "XII. 36", text: "Depart then satisfied, for he also who releases thee is satisfied." },
];

/**
 * How many of each letter are on stage when passage k begins: just enough for
 * whichever later passage needs that letter most. Nothing is ever added.
 */
export function supply(k) {
  const most = {};
  for (const { text } of passages.slice(k)) {
    const used = {};
    for (const char of text.toUpperCase().match(/[A-Z]/g)) used[char] = (used[char] ?? 0) + 1;
    for (const char in used) most[char] = Math.max(most[char] ?? 0, used[char]);
  }
  return most;
}
