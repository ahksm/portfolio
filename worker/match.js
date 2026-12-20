// Which track of the owner's Yandex Music playlist a recording of his is. He records covers of the playlist and names them as
// the playlist does, so the name, and the artist when there is one, is enough most of the time: the same name after folding,
// then the same name without its brackets and version words, then a close one. Close is not sure: below SURE, or too near
// the second best, nothing is linked and the three best are offered.
// The page /admin/music runs this in the owner's browser, where it costs the Worker nothing: matching() is sent as its own
// text, so it uses nothing outside itself. The Worker only checks what the page sends (worker/music.js).
//   const { prepare, best, search, remaining } = matching();
//   best({ title, artist }, prepare(tracks), { taken }) -> { id, score, taken, suggestions: [{ id, score }] }
export function matching() {
  const SURE = 0.85, MARGIN = 0.035;
  const CYRILLIC = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", і: "i", ї: "yi", є: "ye", ґ: "g", ў: "u", қ: "q", ғ: "g", ҳ: "h" };
  // Lower case Latin without accents or punctuation: "Прекрасное далёко" -> "prekrasnoe daleko", "Déjà Vu" -> "deja vu".
  const fold = (text) => String(text ?? "").toLowerCase().replace(/[\u0400-\u04ff]/g, (c) => CYRILLIC[c] ?? "")
    .normalize("NFKD").replace(/\p{M}/gu, "").replace(/&/g, " and ").replace(/['’`´ʼ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  // What two ways of writing a Russian name in Latin letters share: "Parfyumer" and "Parfumer", "lisitsu" and "lisicu",
  // "Evgeniy" and "Yevgeny" come closer. Both sides go through it, so it may be rough.
  const skeleton = (folded) => folded.replace(/shch|sch/g, "sh").replace(/tch/g, "ch").replace(/kh/g, "h").replace(/ph/g, "f").replace(/ck/g, "k")
    .replace(/x/g, "ks").replace(/w/g, "v").replace(/t[sz]/g, "c").replace(/yu/g, "u").replace(/[yj]/g, "i").replace(/(.)\1+/g, "$1");
  // Words that make another take of a song; they must agree for the surest match.
  const MARKS = [[/\b(sped|speed) ?up\b|\bsped\b|\buskorenn\w*/, "sped"], [/\bslow(ed)?\b|\bzamedlenn\w*/, "slowed"], [/\breverb\b/, "reverb"],
    [/\bre ?mi[xk]s?\b|\bremiks\w*|\brmx\b|\bbootleg\b|\bmashup\b|\bmix\b/, "remix"], [/\blive\b|\bunplugged\b|\blaiv\b|\bvzhivuyu\b/, "live"],
    [/\binstrumental\w*|\bkaraoke\b|\bminus\b/, "instrumental"], [/\bacoustic\b|\bakustik\w*/, "acoustic"], [/\bpiano\b/, "piano"], [/\bnightcore\b/, "nightcore"],
    [/\bhardstyle\b/, "hardstyle"], [/\bphonk\b/, "phonk"], [/\bdark\b/, "dark"], [/\bsoul\b/, "soul"]];
  // Words that say nothing of the song: of the owner's own take ("cover", "кавер"), or plain edits of the same recording.
  const NOISE = /\b(cover|covers|covered|kaver|kavera|kaveri|akasymov|my version|moya versiya|radio edit|single version|album version|original version|extended version|original mix|remaster(ed)?|version|versiya|edit|ver)\b/g;
  const BRACKETS = /[([{«【]([^)\]}»】]*)[)\]}»】]/g;
  const tidy = (folded) => folded.replace(/\s+/g, " ").trim();

  // A name -> { full, base, marks }: full is all of it, base the name without brackets, guests, version words and noise.
  function parse(title) {
    const raw = String(title ?? ""), folded = fold(raw), marks = new Set();
    for (const [pattern, mark] of MARKS) if (pattern.test(folded.replace(NOISE, " "))) marks.add(mark);
    let main = fold(raw.replace(BRACKETS, " ")).replace(/\b(feat|ft|featuring)\b.*$/, " ").replace(/\bfrom the (series|film|movie|game|netflix)\b.*$/, " ");
    main = main.replace(NOISE, " ");
    let base = main;
    for (const [pattern] of MARKS) base = base.replace(new RegExp(pattern.source, "g"), " ");
    base = tidy(base) || tidy(main) || folded; // "Live" is a name too
    return { full: skeleton(tidy(folded.replace(NOISE, " "))), base: skeleton(base), marks };
  }
  const people = (text) => String(text ?? "").split(/\s*(?:,|&|;|\/|\band\b|\bx\b|\bfeat\.?|\bft\.?|\bwith\b|\bvs\.?)\s*/i).map((name) => skeleton(fold(name))).filter(Boolean);

  // ---- How alike two folded names are, 0..1 ----
  function distance(a, b) {
    if (a === b) return 0;
    if (!a.length || !b.length) return Math.max(a.length, b.length);
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
      const next = [i];
      for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }
  const near = (a, b) => 1 - distance(a, b) / Math.max(a.length, b.length, 1);
  const sameWord = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && distance(a, b) <= 1);
  function alike(a, b) {
    if (!a || !b) return 0;
    const x = a.split(" "), y = b.split(" ");
    const shared = x.filter((word) => y.some((other) => sameWord(word, other))).length;
    const words = (2 * shared) / (x.length + y.length);
    // One name inside the other as whole words ("Presto" in "A Vivaldi Presto"): something to offer, never sure.
    const [few, many] = x.length <= y.length ? [x, y] : [y, x];
    const inside = few.every((word) => many.some((other) => sameWord(word, other))) && (few.length > 1 || few[0].length >= 4) ? 0.6 + 0.3 * (few.length / many.length) : 0;
    const whole = Math.abs(a.length - b.length) / Math.max(a.length, b.length) > 0.5 ? 0 : near(a, b);
    return Math.max(whole, words, inside);
  }
  const sameSet = (a, b) => a.size === b.size && [...a].every((mark) => b.has(mark));

  // ---- One recording against one track ----
  const prepare = (tracks) => (tracks ?? []).filter((track) => track?.id && track.title).map((track) => ({ track, name: parse(track.title), people: people(track.artists) }));
  // The ways a recording's name may be read: as it is; "Artist - Title" and "Title - Artist" of a file name; without the
  // track number of "01. Title" or "01 Title". A number and a space only may be part of the name ("7 Rings"), so that
  // reading costs a little: the name as it is wins when the playlist has both.
  function readings({ title, artist }) {
    const raw = String(title ?? "").trim(), out = [{ title: raw, artist, cost: 0 }];
    const marked = /^\d{1,3}\s*[.\-_)]\s*(?=\S)/.test(raw), numberless = raw.replace(/^\d{1,3}(?:\s*[.\-_)]\s*|\s+)(?=\S)/, "");
    const cost = numberless === raw || marked ? 0 : 0.04;
    if (numberless !== raw) out.push({ title: numberless, artist, cost });
    for (const [name, paid] of new Map([[numberless, cost], [raw, 0]])) {
      const parts = name.split(/\s+[-–—]\s+/);
      for (let i = 1; i < parts.length; i += 1) {
        const left = parts.slice(0, i).join(" - "), right = parts.slice(i).join(" - ");
        out.push({ title: right, artist: artist || left, cost: paid }, { title: left, artist: artist || right, cost: paid });
      }
    }
    return out.map((one) => ({ ...one, name: parse(one.title), people: people(one.artist) }));
  }
  // The same artists: the most. Every name the recording gives found among the track's ("Badscandal" of "Badscandal,
  // Nito-Onna"): half of it, enough to tell apart two tracks of one name, and still less than all of them ("The Waves" is
  // by "Giant Rooks, Solann" and by "Giant Rooks, Solann, Rundfunk-Tanzorchester Ehrenfeld"). Some of them: a little.
  function artistBonus(ours, theirs) {
    if (!ours.length || !theirs.length) return 0;
    const found = ours.filter((name) => theirs.some((other) => name === other || near(name, other) >= 0.85)).length;
    if (found === ours.length && found === theirs.length) return 0.08;
    if (found === ours.length) return 0.04;
    return (0.04 * found) / Math.max(ours.length, theirs.length);
  }
  function score(reading, one) {
    let { name, people: by } = reading, base = name.base;
    // "Alfie Castley Killer Baby": the track's artist at either end of the name is the artist, not the name.
    for (const person of one.people) {
      if (person.length < 3 || base === person) continue;
      if (base.startsWith(`${person} `)) { base = base.slice(person.length + 1); by = by.length ? by : [person]; }
      else if (base.endsWith(` ${person}`)) { base = base.slice(0, -person.length - 1); by = by.length ? by : [person]; }
    }
    let title;
    if (name.full && name.full === one.name.full) title = 1.06;
    else if (base && base === one.name.base) title = sameSet(name.marks, one.name.marks) ? 0.98 : 0.94;
    else title = Math.min(0.93, alike(base, one.name.base));
    return title + artistBonus(by, one.people);
  }

  /** The track of a recording: id when sure and free; taken: the sure one already has another recording; the three best to offer. */
  function best(recording, prepared, { taken = new Map(), self = null } = {}) {
    const reads = readings(recording);
    const scored = prepared.map((one) => ({ id: one.track.id, score: Math.max(...reads.map((reading) => score(reading, one) - reading.cost)) })).sort((a, b) => b.score - a.score);
    const [top, second] = scored;
    const sure = Boolean(top) && top.score >= SURE && top.score - (second?.score ?? 0) >= MARGIN - 1e-9;
    const owner = sure ? taken.get(top.id) : undefined, free = sure && (owner === undefined || owner === self);
    return {
      id: free ? top.id : null, score: top ? Math.min(1, top.score) : 0, taken: sure && !free ? top.id : null,
      suggestions: scored.slice(0, 3).filter((one) => one.score >= 0.45).map(({ id, score: value }) => ({ id, score: Math.min(1, value) }))
    };
  }
  /** Tracks whose title or artists hold every word of the query, in the playlist's order; all of them for an empty one. */
  function search(query, prepared) {
    const words = skeleton(fold(query)).split(" ").filter(Boolean);
    if (!words.length) return prepared.map((one) => one.track);
    return prepared.filter((one) => {
      const text = skeleton(fold(`${one.track.title} ${one.track.artists ?? ""}`));
      return words.every((word) => text.includes(word));
    }).map((one) => one.track);
  }
  /** The tracks of the playlist that have no recording yet, hidden ones counted as recorded. */
  const remaining = (recordings, tracks) => { const done = new Set((recordings ?? []).map(({ track }) => track).filter(Boolean)); return (tracks ?? []).filter(({ id }) => !done.has(id)); };
  return { fold, skeleton, parse, prepare, best, search, remaining, SURE, MARGIN };
}

export const { fold, skeleton, parse, prepare, best, search, remaining, SURE, MARGIN } = matching();
