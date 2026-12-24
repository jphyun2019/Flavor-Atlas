-- Where the plate or pot is in a checked photo, so the monthly recap can cut it out: the centre and half size of an
-- ellipse as parts of the picture (cx, cy, rx, ry). Null when no whole plate shows. Belongs to photo_ok.
-- Written and read by the server alone, like the rest of the table.
alter table public.posts add column plate real[] check (plate is null or cardinality(plate) = 4);
