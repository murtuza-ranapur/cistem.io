-- View links: short-lived links that show one diagram, read-only, to whoever holds the link. An assistant asks for
-- one so that it can open the diagram in a browser and look at it. Unlike a share link it ends by itself.

create table view_links (
    token      text primary key,
    diagram_id uuid        not null references diagrams (id) on delete cascade,
    expires_at timestamptz not null
);
create index view_links_expires_idx on view_links (expires_at);
