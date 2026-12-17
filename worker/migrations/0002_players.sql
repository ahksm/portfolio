CREATE TABLE players (
  id TEXT PRIMARY KEY,                 -- SHA-256 of the key that only the player's browser has
  name TEXT NOT NULL,
  same TEXT NOT NULL UNIQUE,           -- the name as it is compared: small letters, lookalikes made equal
  created INTEGER NOT NULL,
  seen INTEGER NOT NULL
);
CREATE TABLE scores (
  player TEXT NOT NULL, game TEXT NOT NULL, result INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (player, game)
);
CREATE INDEX scores_game ON scores (game, result, at);
CREATE TABLE runs (                    -- games that have been started: the server's own clock
  id TEXT PRIMARY KEY, game TEXT NOT NULL, since INTEGER NOT NULL
);
CREATE INDEX runs_since ON runs (since);
ALTER TABLE visits ADD COLUMN player TEXT; -- the name, if the visitor has given one
