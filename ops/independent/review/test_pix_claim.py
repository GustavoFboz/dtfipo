"""Run only in a new local PostgreSQL cluster. No network, application DB or provider."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import subprocess
import tempfile
import time

BASE = Path(__file__).resolve().parent
DB = "arcovya_pix_fixture"
PARTIES = 12
IDS = "'11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'"
CALL = f"select arcovya_fixture.claim({IDS},'cus_fixture',500,1,false);"
TABLE = "arcovya_fixture.grant_once"


def check(ok, message):
    if not ok:
        raise RuntimeError(message)


def run():
    check(os.geteuid() != 0, "Non-root test runner required")
    bins = sorted((p.parent for p in Path("/usr/lib/postgresql").glob("[0-9]*/bin/initdb")
                   if p.parents[1].name.isdigit()), key=lambda p: int(p.parent.name))
    check(bool(bins), "PostgreSQL server tools required")
    bindir = bins[-1]
    with tempfile.TemporaryDirectory(prefix="arc-pix-", dir="/tmp") as temp:
        data = str(Path(temp) / "data")
        # Do not inherit a service file, connection string, PG options or credentials.
        env = {"PATH": "/usr/bin:/bin", "HOME": temp, "LANG": "C"}

        def command(*args, input_text=None, label="admin"):
            cmd = [str(bindir / args[0]), *args[1:]]
            return subprocess.run(cmd, input=input_text, timeout=30, cwd=temp, text=True,
                                  check=True, stdout=subprocess.PIPE,
                                  env={**env, "PGAPPNAME": label}).stdout.strip()

        def sql(statement, db=DB, label="admin"):
            return command("psql", "-X", "-w", "-Atq", "-v", "ON_ERROR_STOP=1",
                           "-h", temp, "-p", "54543", "-d", db,
                           input_text=statement, label=label)

        def start():
            opts = (f"-k {temp} -p 54543 -c listen_addresses= -c cluster_name=arcovya_claim_fixture "
                    "-c unix_socket_permissions=0700 -c max_connections=28 -c shared_buffers=16MB "
                    "-c statement_timeout=18000 -c idle_in_transaction_session_timeout=18000")
            command("pg_ctl", "-w", "-t", "20", "-D", data, "-l", str(Path(temp) / "pg.log"),
                    "-o", opts, "start")

        def stop():
            command("pg_ctl", "-w", "-D", data, "-m", "fast", "stop")

        command("initdb", "--no-locale", "-E", "UTF8", "--auth-local=peer",
                "--auth-host=reject", "-D", data)
        start()
        try:
            sql(f"create database {DB};", "postgres")
            sql((BASE / "pix-claim-fixture.sql").read_text(encoding="utf8"))
            sql(f"insert into {TABLE} values (true,{IDS},'cus_fixture',500,1,false,true,"
                "null,clock_timestamp()+interval '10 minutes',null);")
            check(sql(CALL) == "f", "Missing approval accepted")
            sql(f"update {TABLE} set approved_at=clock_timestamp();")
            for wrong in [CALL.replace("11111111-", "55555555-"), CALL.replace("22222222-", "55555555-"),
                          CALL.replace("33333333-", "55555555-"), CALL.replace("fixture',500", "other',500"),
                          CALL.replace(",500,", ",501,"), CALL.replace(",1,false", ",2,false"),
                          CALL.replace("false", "true")]:
                check(sql(wrong) == "f", "Unbound claim accepted")
            check(sql("begin; " + CALL + " rollback;") == "t", "Rollback precondition failed")
            # Prevent any winner until all twelve independent sessions are waiting on a lock.
            holder = subprocess.Popen([str(bindir / "psql"), "-X", "-w", "-Atq", "-v", "ON_ERROR_STOP=1",
                                       "-h", temp, "-p", "54543", "-d", DB],
                                      text=True, cwd=temp, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                                      env={**env, "PGAPPNAME": "claim_holder"})
            def wait_for(label, condition, n):
                deadline = time.monotonic() + 10
                while time.monotonic() < deadline:
                    count = sql(f"select count(*) from pg_stat_activity where datname=current_database() "
                                f"and application_name='{label}' and {condition};")
                    if count == str(n):
                        return
                    time.sleep(.05)
                raise RuntimeError(f"Barrier did not reach {n} for {label}")

            try:
                holder.stdin.write(f"begin; select singleton from {TABLE} for update;\n")
                holder.stdin.flush()
                wait_for("claim_holder", "state='idle in transaction'", 1)
                with ThreadPoolExecutor(max_workers=PARTIES) as pool:
                    jobs = [pool.submit(sql, CALL, DB, "claim_racer") for _ in range(PARTIES)]
                    try:
                        wait_for("claim_racer", "wait_event_type='Lock'", PARTIES)
                    finally:
                        holder.communicate("commit;\n", timeout=5)
                    check(holder.returncode == 0, "Holder did not commit")
                    results = [j.result() for j in jobs]
            finally:
                if holder.poll() is None:
                    holder.kill()
                    holder.wait()
            check(results.count("t") == 1 and results.count("f") == PARTIES-1, "Race admitted duplicates")
            check(sql(f"select count(*) from {TABLE} where consumed_at is not null;") == "1", "Missing claim")
            stop()
            start()
            check(sql(CALL) == "f", "Replay after restart admitted")
            print("PIX_CLAIM_OK PostgreSQL", sql("show server_version;").split()[0],
                  "waiting=12 committed=1 denied=11 replay_after_restart=blocked")
        finally:
            if (Path(data) / "postmaster.pid").is_file():
                stop()


if __name__ == "__main__":
    run()
