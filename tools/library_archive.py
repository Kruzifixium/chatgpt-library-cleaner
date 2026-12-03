#!/usr/bin/env python3
from pathlib import Path
import argparse
import csv
import json
import sqlite3

class ArchiveCatalog:
    def __init__(self, database):
        self.database = Path(database).expanduser().resolve()

    def _connect(self):
        con = sqlite3.connect(self.database)
        con.row_factory = sqlite3.Row
        con.execute(
            """
            create table if not exists chats (
                id text primary key,
                title text not null,
                created text,
                last_used text,
                where_location text,
                project text,
                archived text,
                pinned text,
                queued text,
                new_title text,
                move_to text,
                protected text,
                read text,
                source_path text not null
            )
            """
        )
        return con

    def stats(self):
        with self._connect() as con:
            scalar = lambda sql: con.execute(sql).fetchone()[0]
            by_category = [
                dict(row) for row in con.execute(
                    "select category, count(*) as count, coalesce(sum(size_bytes),0) as bytes "
                    "from contents group by category order by bytes desc"
                )
            ]
            return {
                "database": str(self.database),
                "snapshots": scalar("select count(*) from snapshots"),
                "unique_contents": scalar("select count(*) from contents"),
                "provenance_rows": scalar("select count(*) from files"),
                "duplicate_rows": scalar("select count(*) from files where status='duplicate-source'"),
                "excluded_rows": scalar("select count(*) from files where status='excluded'"),
                "indexed_text": scalar("select count(*) from text_index"),
                "chats": scalar("select count(*) from chats"),
                "unique_bytes": scalar("select coalesce(sum(size_bytes),0) from contents"),
                "categories": by_category,
            }

    def search(self, query, limit=50):
        with self._connect() as con:
            rows = con.execute(
                """
                select fts.path, c.category, c.size_bytes, c.sha256
                from text_fts fts
                join contents c on c.id = fts.rowid
                where text_fts match ?
                limit ?
                """,
                (query, limit),
            )
            return [dict(row) for row in rows]

    def list_contents(self, category=None, limit=100):
        with self._connect() as con:
            if category:
                rows = con.execute(
                    """
                    select id, canonical_name, canonical_path, category,
                           size_bytes, sha256
                    from contents
                    where category=?
                    order by canonical_name collate nocase
                    limit ?
                    """,
                    (category, limit),
                )
            else:
                rows = con.execute(
                    """
                    select id, canonical_name, canonical_path, category,
                           size_bytes, sha256
                    from contents
                    order by canonical_name collate nocase
                    limit ?
                    """,
                    (limit,),
                )
            return [dict(row) for row in rows]

    def locate(self, sha256):
        with self._connect() as con:
            rows = con.execute(
                """
                select s.name as snapshot, f.relative_path, f.status,
                       f.size_bytes, c.canonical_path
                from files f
                join snapshots s on s.id=f.snapshot_id
                left join contents c on c.id=f.content_id
                where c.sha256=?
                order by s.name, f.relative_path
                """,
                (sha256,),
            )
            return [dict(row) for row in rows]

    def search_chats(self, query, limit=50):
        with self._connect() as con:
            rows = con.execute(
                """
                select id, title, created, last_used, where_location, project,
                       archived, pinned, queued, new_title, move_to, protected, read
                from chats
                where title like ? or project like ? or id like ?
                order by coalesce(last_used, created) desc
                limit ?
                """,
                (f"%{query}%", f"%{query}%", f"%{query}%", limit),
            )
            return [dict(row) for row in rows]

    def verify(self):
        with self._connect() as con:
            integrity = con.execute("pragma integrity_check").fetchone()[0]
            missing = 0
            for row in con.execute("select canonical_path from contents"):
                if not Path(row["canonical_path"]).exists():
                    missing += 1
            return {
                "integrity_ok": integrity == "ok",
                "integrity_result": integrity,
                "missing_canonical": missing,
            }

def project_list(database):
    con = sqlite3.connect(Path(database).expanduser().resolve())
    rows = con.execute(
        """
        select case when project='' then '<none>' else project end as project,
               count(*) as count
        from chats
        group by project
        order by count desc, project
        """
    )
    result = [{"project": row[0], "count": row[1]} for row in rows]
    con.close()
    return result

def import_chat_index(database, csv_path):
    database = Path(database).expanduser().resolve()
    csv_path = Path(csv_path).expanduser().resolve()
    con = sqlite3.connect(database)
    con.execute(
        """
        create table if not exists chats (
            id text primary key,
            title text not null,
            created text,
            last_used text,
            where_location text,
            project text,
            archived text,
            pinned text,
            queued text,
            new_title text,
            move_to text,
            protected text,
            read text,
            source_path text not null
        )
        """
    )
    rows = 0
    with csv_path.open(encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            con.execute(
                """
                insert into chats (
                    id,title,created,last_used,where_location,project,
                    archived,pinned,queued,new_title,move_to,protected,read,source_path
                ) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                on conflict(id) do update set
                    title=excluded.title,
                    created=excluded.created,
                    last_used=excluded.last_used,
                    where_location=excluded.where_location,
                    project=excluded.project,
                    archived=excluded.archived,
                    pinned=excluded.pinned,
                    queued=excluded.queued,
                    new_title=excluded.new_title,
                    move_to=excluded.move_to,
                    protected=excluded.protected,
                    read=excluded.read,
                    source_path=excluded.source_path
                """,
                (
                    row.get("id",""),
                    row.get("title",""),
                    row.get("created",""),
                    row.get("last_used",""),
                    row.get("where",""),
                    row.get("project",""),
                    row.get("archived",""),
                    row.get("pinned",""),
                    row.get("queued",""),
                    row.get("new_title",""),
                    row.get("move_to",""),
                    row.get("protected",""),
                    row.get("read",""),
                    str(csv_path),
                ),
            )
            rows += 1
    con.commit()
    con.close()
    return {"rows": rows, "database": str(database), "source": str(csv_path)}

def main():
    parser = argparse.ArgumentParser(description="Inspect the local ChatGPT Library archive")
    parser.add_argument("--db", default="~/Library/Archive/ChatGPT/Library-Archive/DB/archive.db")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("stats")
    p = sub.add_parser("search")
    p.add_argument("query")
    p.add_argument("--limit", type=int, default=50)

    p = sub.add_parser("chat-search")
    p.add_argument("query")
    p.add_argument("--limit", type=int, default=50)

    sub.add_parser("projects")

    p = sub.add_parser("import-chats")
    p.add_argument("csv_path")

    p = sub.add_parser("list")
    p.add_argument("--category")
    p.add_argument("--limit", type=int, default=100)

    p = sub.add_parser("locate")
    p.add_argument("sha256")

    sub.add_parser("verify")

    p = sub.add_parser("export-chats")
    p.add_argument("output_path")

    p = sub.add_parser("rebuild")
    p.add_argument("--chat-csv")

    args = parser.parse_args()
    catalog = ArchiveCatalog(args.db)

    if args.command == "stats":
        result = catalog.stats()
    elif args.command == "search":
        result = catalog.search(args.query, args.limit)
    elif args.command == "chat-search":
        result = catalog.search_chats(args.query, args.limit)
    elif args.command == "projects":
        result = project_list(args.db)
    elif args.command == "import-chats":
        result = import_chat_index(args.db, args.csv_path)
    elif args.command == "list":
        result = catalog.list_contents(args.category, args.limit)
    elif args.command == "locate":
        result = catalog.locate(args.sha256)
    elif args.command == "export-chats":
        with sqlite3.connect(catalog.database) as con, open(args.output_path, "w", encoding="utf-8", newline="") as fh:
            rows = con.execute(
                "select id,title,created,last_used,where_location,project,archived,pinned,queued,new_title,move_to,protected,read from chats order by coalesce(last_used,created) desc"
            )
            writer = csv.writer(fh)
            writer.writerow(["id","title","created","last_used","where","project","archived","pinned","queued","new_title","move_to","protected","read"])
            writer.writerows(rows)
        result = {"output": str(Path(args.output_path).resolve())}
    elif args.command == "rebuild":
        if not args.chat_csv:
            raise SystemExit("--chat-csv is required for rebuild")
        result = import_chat_index(args.db, args.chat_csv)
    else:
        result = catalog.verify()

    print(json.dumps(result, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    main()
