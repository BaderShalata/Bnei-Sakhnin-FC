#!/usr/bin/env python3
"""Keep the club website's server in step with this repository.

The server accepts SFTP only, into src/, public/, prisma/ and storage/. This script writes
the first three. storage/ holds photos uploaded through the website and is never touched.

  deploy --base REF --target REF [--dry-run]
      Upload the files that changed between two commits and delete the ones removed.
      First checks every one of those files on the server against REF. If any was edited
      on the server since REF was deployed, nothing is written: that edit would otherwise
      be overwritten without anybody seeing it.

  drift --base REF [--capture] [--github-output]
      Compare the whole server with REF and list what differs. With --capture, write the
      server's version of each difference into the working tree, so it can be committed
      to a branch for review.

Credentials come from the environment: SFTP_HOST, SFTP_PORT, SFTP_USER, SFTP_PASSWORD.
The server's host key is pinned in deploy/known_hosts. A server presenting any other key
is refused.

Existing files are rewritten in place, so they keep their owner and mode. New files and
folders get the modes the server already uses (0664 and setgid 2775), so the server's own
build, which runs as another user in the same group, can still change them.
"""
from __future__ import annotations

import argparse
import os
import posixpath
import stat
import subprocess
import sys
from datetime import datetime, timezone

import paramiko

ROOTS = ("src", "public", "prisma")
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
FILE_MODE = 0o664
DIR_MODE = 0o2775


# --- git -------------------------------------------------------------------------------

def git(*args: str) -> bytes:
    return subprocess.run(["git", "-C", REPO, *args], check=True, capture_output=True).stdout


def resolve(ref: str) -> str:
    try:
        return git("rev-parse", "--verify", f"{ref}^{{commit}}").decode().strip()
    except subprocess.CalledProcessError:
        sys.exit(f"Unknown commit or tag: {ref}")


def blob(ref: str, path: str) -> bytes:
    return git("show", f"{ref}:{path}")


def changes(base: str, target: str) -> list[tuple[str, str]]:
    """(status, path) for files under ROOTS that differ between two commits."""
    raw = git("diff", "--name-status", "-z", "--no-renames", base, target, "--", *ROOTS)
    parts = [p.decode("utf-8") for p in raw.split(b"\0") if p]
    return [(parts[i][0], parts[i + 1]) for i in range(0, len(parts), 2)]


def tracked(ref: str) -> list[str]:
    raw = git("ls-tree", "-r", "-z", "--name-only", ref, "--", *ROOTS)
    return [p.decode("utf-8") for p in raw.split(b"\0") if p]


def commit_time(ref: str) -> float:
    return float(git("show", "-s", "--format=%ct", ref).decode().strip())


# --- server ----------------------------------------------------------------------------

def connect() -> tuple[paramiko.SSHClient, paramiko.SFTPClient]:
    missing = [k for k in ("SFTP_HOST", "SFTP_USER", "SFTP_PASSWORD") if not os.environ.get(k)]
    if missing:
        sys.exit(f"Missing environment variables: {', '.join(missing)}")
    client = paramiko.SSHClient()
    client.load_host_keys(os.path.join(HERE, "known_hosts"))
    client.set_missing_host_key_policy(paramiko.RejectPolicy())
    client.connect(
        os.environ["SFTP_HOST"],
        int(os.environ.get("SFTP_PORT") or 22),
        username=os.environ["SFTP_USER"],
        password=os.environ["SFTP_PASSWORD"],
        look_for_keys=False,
        allow_agent=False,
        timeout=30,
    )
    return client, client.open_sftp()


def is_missing(error: IOError) -> bool:
    return getattr(error, "errno", None) == 2


def read_remote(sftp: paramiko.SFTPClient, path: str) -> bytes | None:
    try:
        with sftp.open(path, "rb") as f:
            f.prefetch()
            return f.read()
    except IOError as e:
        if is_missing(e):
            return None
        raise


def make_dirs(sftp: paramiko.SFTPClient, directory: str) -> None:
    parts = [p for p in directory.split("/") if p]
    for i in range(1, len(parts) + 1):
        d = "/".join(parts[:i])
        try:
            sftp.stat(d)
        except IOError as e:
            if not is_missing(e):
                raise
            sftp.mkdir(d)
            sftp.chmod(d, DIR_MODE)


def write_remote(sftp: paramiko.SFTPClient, path: str, data: bytes) -> None:
    try:
        sftp.stat(path)
        existed = True
    except IOError as e:
        if not is_missing(e):
            raise
        existed = False
        make_dirs(sftp, posixpath.dirname(path))
    # "wb" truncates and rewrites the same file, keeping its owner and mode.
    with sftp.open(path, "wb") as f:
        f.set_pipelined(True)
        f.write(data)
    if not existed:
        sftp.chmod(path, FILE_MODE)


def walk_remote(sftp: paramiko.SFTPClient, top: str, out: dict[str, paramiko.SFTPAttributes]) -> None:
    try:
        entries = sftp.listdir_attr(top)
    except IOError as e:
        if is_missing(e):
            return
        raise
    for a in entries:
        path = f"{top}/{a.filename}"
        if stat.S_ISDIR(a.st_mode or 0):
            walk_remote(sftp, path, out)
        elif stat.S_ISREG(a.st_mode or 0):
            out[path] = a


# --- commands --------------------------------------------------------------------------

def summary(lines: list[str]) -> None:
    """Print, and add to the GitHub Actions job summary when running there."""
    text = "\n".join(lines)
    print(text)
    target = os.environ.get("GITHUB_STEP_SUMMARY")
    if target:
        with open(target, "a", encoding="utf-8") as f:
            f.write(text + "\n")


def cmd_deploy(args: argparse.Namespace) -> int:
    base, target = resolve(args.base), resolve(args.target)
    todo = changes(base, target)
    if not todo:
        summary([f"Nothing under {', '.join(ROOTS)} changed between {base[:7]} and {target[:7]}."])
        return 0

    client, sftp = connect()
    try:
        # 1. Plan each file. The server copy must be either what `base` deployed (safe to
        #    replace) or already what `target` wants (nothing to do: a captured server edit
        #    that was merged, or a re-run after an interrupted deploy). Anything else is an
        #    edit made on the server that this deploy would destroy.
        conflicts: list[str] = []
        plan: list[tuple[str, str]] = []  # (status, path) still to apply
        for status, path in todo:
            on_server = read_remote(sftp, path)
            wanted = None if status == "D" else blob(target, path)
            before = None if status == "A" else blob(base, path)
            if on_server == wanted:
                continue
            if on_server == before:
                plan.append((status, path))
            elif on_server is None:
                conflicts.append(f"- `{path}`: deleted on the server since {base[:7]} was deployed")
            elif status == "A":
                conflicts.append(f"- `{path}`: already exists on the server with other content")
            else:
                conflicts.append(f"- `{path}`: changed on the server since {base[:7]} was deployed")
        if conflicts:
            summary([
                "## Deploy refused: the server was changed outside GitHub",
                "",
                *conflicts,
                "",
                "Nothing was uploaded. Bring those server edits into the repository first",
                "(the *Check the server* workflow captures them on the `server-changes` branch),",
                "then push again.",
            ])
            return 1

        # 2. Upload and delete.
        verb = "Would" if args.dry_run else "Did"
        if not plan:
            summary([f"The server already holds {target[:7]}: nothing to upload."])
            return 0
        done: list[str] = []
        for status, path in plan:
            if status == "D":
                if not args.dry_run:
                    try:
                        sftp.remove(path)
                    except IOError as e:
                        if not is_missing(e):
                            raise
                done.append(f"- delete `{path}`")
            else:
                if not args.dry_run:
                    write_remote(sftp, path, blob(target, path))
                done.append(f"- {'add' if status == 'A' else 'update'} `{path}`")
        summary([
            f"## {verb} deploy {base[:7]} → {target[:7]} ({len(done)} files)",
            "",
            *done,
            "",
            "Files in `public/` are served as soon as they are on the server. Changes to",
            "`src/` and `prisma/` reach visitors when the server rebuilds the site.",
        ])
        return 0
    finally:
        sftp.close()
        client.close()


def cmd_drift(args: argparse.Namespace) -> int:
    base = resolve(args.base)
    since = commit_time(base)
    expected = set(tracked(base))

    client, sftp = connect()
    try:
        remote: dict[str, paramiko.SFTPAttributes] = {}
        for top in ROOTS:
            walk_remote(sftp, top, remote)

        differences: list[tuple[str, str]] = []  # (kind, path)
        for path, attrs in sorted(remote.items()):
            if path not in expected:
                differences.append(("added on the server", path))
                continue
            want = blob(base, path)
            # public/ is mostly large images: skip the download when the size matches and
            # the server copy is not newer than the commit. src/ and prisma/ are compared
            # byte for byte every time.
            if (path.startswith("public/") and attrs.st_size == len(want)
                    and (attrs.st_mtime or 0) <= since):
                continue
            if read_remote(sftp, path) != want:
                differences.append(("changed on the server", path))
        for path in sorted(expected - remote.keys()):
            differences.append(("deleted on the server", path))

        if args.capture:
            for kind, path in differences:
                local = os.path.join(REPO, *path.split("/"))
                if kind == "deleted on the server":
                    if os.path.exists(local):
                        os.remove(local)
                else:
                    os.makedirs(os.path.dirname(local), exist_ok=True)
                    with open(local, "wb") as f:
                        f.write(read_remote(sftp, path) or b"")
    finally:
        sftp.close()
        client.close()

    if args.github_output and os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write(f"changed={'true' if differences else 'false'}\n")

    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    if not differences:
        summary([f"Server matches {base[:7]} ({stamp})."])
        return 0
    summary([
        f"## The server differs from {base[:7]} ({stamp})",
        "",
        *[f"- {kind}: `{path}`" for kind, path in differences],
    ])
    return 0 if args.github_output else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    d = sub.add_parser("deploy", help="upload what changed between two commits")
    d.add_argument("--base", required=True, help="the commit the server currently holds (e.g. the live tag)")
    d.add_argument("--target", required=True, help="the commit to deploy")
    d.add_argument("--dry-run", action="store_true", help="check and list, write nothing")
    d.set_defaults(func=cmd_deploy)
    r = sub.add_parser("drift", help="compare the server with a commit")
    r.add_argument("--base", required=True)
    r.add_argument("--capture", action="store_true", help="write server versions into the working tree")
    r.add_argument("--github-output", action="store_true", help="report via GITHUB_OUTPUT and exit 0")
    r.set_defaults(func=cmd_drift)
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
