"""Apply a small set of placement rows (off_taxo / off_tax) to a live product database, with a built-in way back.

A rule change that only affects some products (frozen ready meals) does not need the 96-minute full rebuild shipped to the server:
rebuild on a COPY, extract the changed rows into a small SQLite file with the same two tables, then run this on the server:

  python3 apply_taxo_rows.py /data/off_local.db /data/frozen_ship.db            # dry run: counts only
  python3 apply_taxo_rows.py /data/off_local.db /data/frozen_ship.db --apply

Before writing, the rows about to be replaced are copied to off_taxo_bak_<stamp> / off_tax_bak_<stamp> in the same database, and the
whole change is one transaction. The way back (printed after --apply):
  begin; delete from off_taxo where code in (select code from off_taxo_bak_<stamp>);
         insert into off_taxo select * from off_taxo_bak_<stamp>;
         delete from off_tax where code in (select code from off_taxo_bak_<stamp>);
         insert into off_tax select * from off_tax_bak_<stamp>; commit;
(a code that had no old row is not in the backup and keeps its new row; the dry run prints how many of the ship's codes already have a row.)
Afterwards rebuild the alternatives index (python -m scripts.build_alt_index)."""
import sqlite3
import sys
import time


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    live, ship, apply = sys.argv[1], sys.argv[2], "--apply" in sys.argv
    d = sqlite3.connect(live, timeout=60, isolation_level=None)
    d.execute("attach ? as s", (ship,))
    n_taxo = d.execute("select count(*) from s.off_taxo").fetchone()[0]
    n_tax = d.execute("select count(*) from s.off_tax").fetchone()[0]
    have = d.execute("select count(*) from off_taxo where code in (select code from s.off_taxo)").fetchone()[0]
    print(f"ship: {n_taxo} placements, {n_tax} group rows; {have} of them already have a row in {live}")
    if not n_taxo or n_taxo > 200000:
        sys.exit("refusing: the ship file is empty or too big for a partial update (use a full swap)")
    if not apply:
        print("dry run: nothing written")
        return
    stamp = time.strftime("%Y%m%d%H%M%S")
    d.execute("begin immediate")
    d.execute(f"create table off_taxo_bak_{stamp} as select * from off_taxo where code in (select code from s.off_taxo)")
    d.execute(f"create table off_tax_bak_{stamp} as select * from off_tax where code in (select code from s.off_taxo)")
    d.execute("delete from off_tax where code in (select code from s.off_taxo)")
    d.execute("delete from off_taxo where code in (select code from s.off_taxo)")
    d.execute("insert into off_taxo select * from s.off_taxo")
    d.execute("insert into off_tax select * from s.off_tax")
    d.execute("commit")
    after = d.execute("select count(*) from off_taxo where code in (select code from s.off_taxo) and category = (select category from s.off_taxo limit 1)").fetchone()[0]
    print(f"applied: {after} rows now carry the new category; backup tables off_taxo_bak_{stamp}, off_tax_bak_{stamp}")
    print(f"way back: begin; delete from off_taxo where code in (select code from off_taxo_bak_{stamp}); insert into off_taxo select * from off_taxo_bak_{stamp}; "
          f"delete from off_tax where code in (select code from off_taxo_bak_{stamp}); insert into off_tax select * from off_tax_bak_{stamp}; commit;")


if __name__ == "__main__":
    main()
