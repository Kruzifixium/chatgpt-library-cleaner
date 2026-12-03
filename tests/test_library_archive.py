import sqlite3
import tempfile
import unittest
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from library_archive import ArchiveCatalog


class ArchiveCatalogTests(unittest.TestCase):
    def make_db(self, root: Path) -> Path:
        db = root / "archive.db"
        con = sqlite3.connect(db)
        con.executescript("""
        create table chats (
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
        );
        create table snapshots (
            id integer primary key,
            name text not null
        );
        create table contents (
            id integer primary key,
            sha256 text not null,
            size_bytes integer not null,
            extension text not null,
            category text not null,
            canonical_path text,
            canonical_name text
        );
        create table files (
            id integer primary key,
            content_id integer,
            snapshot_id integer,
            relative_path text,
            filename text,
            extension text,
            size_bytes integer,
            inode integer,
            mtime_ns integer,
            status text
        );
        create table text_index (
            content_id integer primary key,
            path text,
            text text
        );
        create virtual table text_fts using fts5(path, text);
        """)
        con.executemany(
            "insert into snapshots values (?,?)",
            [(1, "snap-a"), (2, "snap-b")],
        )
        con.executemany(
            "insert into contents values (?,?,?,?,?,?,?)",
            [
                (1, "abc123", 10, ".txt", "text", str(root / "Content/text/notes.txt"), "notes.txt"),
                (2, "def456", 20, ".png", "image", str(root / "Content/image/hero.png"), "hero.png"),
            ],
        )
        con.executemany(
            "insert into files values (?,?,?,?,?,?,?,?,?,?)",
            [
                (1, 1, 1, "notes.txt", "notes.txt", ".txt", 10, 1, 1, "canonical-source"),
                (2, 1, 2, "renamed.txt", "renamed.txt", ".txt", 10, 2, 2, "duplicate-source"),
                (3, 2, 1, "hero.png", "hero.png", ".png", 20, 3, 3, "canonical-source"),
            ],
        )
        con.executemany(
            "insert into text_fts(rowid,path,text) values (?,?,?)",
            [
                (1, str(root / "Content/text/notes.txt"), "PianoX guild"),
                (2, str(root / "Content/image/hero.png"), "image"),
            ],
        )
        con.commit()
        con.close()
        (root / "Content/text").mkdir(parents=True)
        (root / "Content/image").mkdir(parents=True)
        (root / "Content/text/notes.txt").write_text("PianoX guild", encoding="utf-8")
        (root / "Content/image/hero.png").write_bytes(b"x" * 20)
        return db

    def test_stats_sums_catalog(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            db = self.make_db(root)
            catalog = ArchiveCatalog(db)
            stats = catalog.stats()
            self.assertEqual(stats["unique_contents"], 2)
            self.assertEqual(stats["provenance_rows"], 3)
            self.assertEqual(stats["duplicate_rows"], 1)

    def test_search_uses_full_text_index(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            db = self.make_db(root)
            results = ArchiveCatalog(db).search("PianoX")
            self.assertEqual(len(results), 1)
            self.assertIn("notes.txt", results[0]["path"])

    def test_verify_reports_no_missing_canonical_files(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            db = self.make_db(root)
            result = ArchiveCatalog(db).verify()
            self.assertTrue(result["integrity_ok"])
            self.assertEqual(result["missing_canonical"], 0)

    def test_provenance_returns_all_snapshot_paths_for_content(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            db = self.make_db(root)
            rows = ArchiveCatalog(db).locate("abc123")
            self.assertEqual(len(rows), 2)
            self.assertEqual(
                {(r["snapshot"], r["relative_path"]) for r in rows},
                {("snap-a", "notes.txt"), ("snap-b", "renamed.txt")},
            )

    def test_import_chat_index_preserves_chat_metadata(self):
        from library_archive import import_chat_index
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            db = self.make_db(root)
            csv_path = root / "chats.csv"
            csv_path.write_text(
                "id,title,created,last_used,where,project,archived,pinned\n"
                "abc,Test Chat,2026-11-01T00:00:00Z,2026-11-02T00:00:00Z,main,KONTOR,,true\n",
                encoding="utf-8",
            )
            stats = import_chat_index(db, csv_path)
            self.assertEqual(stats["rows"], 1)
            con = sqlite3.connect(db)
            row = con.execute(
                "select id,title,project,pinned from chats where id='abc'"
            ).fetchone()
            con.close()
            self.assertEqual(row, ("abc", "Test Chat", "KONTOR", "true"))

    def test_project_list_returns_grouped_chat_counts(self):
        from library_archive import project_list
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            db = self.make_db(root)
            con = sqlite3.connect(db)
            con.executemany(
                "insert into chats (id,title,project,source_path) values (?,?,?,?)",
                [
                    ("a","A","KONTOR","x"),
                    ("b","B","KONTOR","x"),
                    ("c","C","","x"),
                ],
            )
            con.commit()
            con.close()
            rows = project_list(db)
            self.assertEqual(rows[0], {"project": "KONTOR", "count": 2})
            self.assertIn({"project": "<none>", "count": 1}, rows)


if __name__ == "__main__":
    unittest.main()
