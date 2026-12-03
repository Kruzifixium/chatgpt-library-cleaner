#!/usr/bin/env python3
from pathlib import Path
import argparse
import json
import sqlite3

class ArchiveCatalog:
    def __init__(self, database):
        self.database = Path(database).expanduser().resolve()

    def _connect(self):
        con = sqlite3.connect(self.database)
        con.row_factory = sqlite3.Row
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
                "unique_bytes": scalar("select coalesce(sum(size_bytes),0) from contents"),
                "categories": by_category,
            }

    def search(self, query, limit=50):
        with self._connect() as con:
            rows = con.execute(
                """
                select fts.path, c.category, c.size_bytes, c.sha256
                from text_fts fts
                join contents c on c.canonical_path = fts.path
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

def main():
    parser = argparse.ArgumentParser(description="Inspect the local ChatGPT Library archive")
    parser.add_argument("--db", default="~/Library/Archive/ChatGPT/Library-Archive/DB/archive.db")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("stats")
    p = sub.add_parser("search")
    p.add_argument("query")
    p.add_argument("--limit", type=int, default=50)

    p = sub.add_parser("list")
    p.add_argument("--category")
    p.add_argument("--limit", type=int, default=100)

    p = sub.add_parser("locate")
    p.add_argument("sha256")

    sub.add_parser("verify")

    args = parser.parse_args()
    catalog = ArchiveCatalog(args.db)

    if args.command == "stats":
        result = catalog.stats()
    elif args.command == "search":
        result = catalog.search(args.query, args.limit)
    elif args.command == "list":
        result = catalog.list_contents(args.category, args.limit)
    elif args.command == "locate":
        result = catalog.locate(args.sha256)
    else:
        result = catalog.verify()

    print(json.dumps(result, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    main()
