ALTER TABLE visits ADD COLUMN visitor TEXT;   -- a random number of the browser: one message a day for each
CREATE INDEX visits_visitor ON visits (visitor);
CREATE TABLE owners (visitor TEXT PRIMARY KEY, at INTEGER NOT NULL); -- browsers of akasymov, nobody is told about them
