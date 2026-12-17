CREATE TABLE visits (
  id TEXT PRIMARY KEY,
  started INTEGER NOT NULL,
  last INTEGER NOT NULL DEFAULT 0,
  over INTEGER NOT NULL DEFAULT 0,     -- the page has been left or put away
  played INTEGER NOT NULL DEFAULT 0,   -- they have pressed "Singleplayer"
  seconds INTEGER NOT NULL DEFAULT 0,
  day INTEGER NOT NULL DEFAULT 1,      -- on how many days this browser has been here
  country TEXT, city TEXT, network TEXT, device TEXT, browser TEXT, lang TEXT, touch INTEGER, came TEXT,
  seen TEXT,                           -- JSON: sections, projects, games, links
  message INTEGER,                     -- the message in Telegram, if the Worker has sent it itself
  told INTEGER                         -- when the owner was told
);
CREATE INDEX visits_started ON visits (started);
CREATE INDEX visits_told ON visits (told, last);
CREATE TABLE talks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visit TEXT, at INTEGER NOT NULL, who TEXT NOT NULL, question TEXT NOT NULL, answer TEXT NOT NULL, model TEXT, ms INTEGER
);
CREATE INDEX talks_at ON talks (at);
CREATE INDEX talks_visit ON talks (visit, at);
