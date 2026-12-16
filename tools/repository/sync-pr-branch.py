#!/usr/bin/env python3
"""Mirror a PR's net change across independent histories, using only trusted tools."""

import argparse
import base64
from importlib.util import module_from_spec, spec_from_file_location
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import tempfile


def load_tool(name):
    spec = spec_from_file_location(name, Path(__file__).with_name(name + ".py"))
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


comments = load_tool("sync-gitea-pr-comments")
export = load_tool("export-public-core")
MANIFEST = Path(__file__).with_name("public-core-export.json")
SHA = r"[0-9a-f]{40}"
MARKERS = {"gitea": "v2", "github": "github"}
BASE = {"gitea": "develop", "github": "main"}


def branch_name(pr):
    head = pr["head"]
    # Gitea changes ref to refs/pull/N/head when the source branch is deleted.
    return head["label"] if head["ref"].startswith("refs/pull/") else head["ref"]


def is_mirror(pr, source):
    pattern = "github" if source == "gitea" else "v2|gitea:[^:]+"
    return bool(re.search(
        rf"<!-- anyflows-pr-source:(?:{pattern}):[1-9]\d*:{SHA} -->\s*\Z", pr.get("body") or ""
    )) or comments.is_export_branch(branch_name(pr)) or bool(
        re.fullmatch(rf"sync/github-pr-[1-9]\d*(?:-{SHA})?", branch_name(pr))
    )


def metadata(pr, source, repository, url, revision):
    title = pr["title"]
    body = pr.get("body") or ""
    if source == "gitea":
        title = comments.public_text(title, repository, url)
        body = comments.public_text(body, repository, url)
    marker = f"<!-- anyflows-pr-source:{MARKERS[source]}:{pr['number']}:{revision} -->"
    return {"title": title, "body": body + ("\n\n" if body else "") + marker}


def find_target(pulls, source, number, repo, base):
    marker = rf"<!-- anyflows-pr-source:{MARKERS[source]}:{number}:{SHA} -->\s*\Z"
    matches = [
        pr for pr in pulls if pr["base"]["ref"] == base
        and (pr["head"].get("repo") or {}).get("full_name") == repo
        and re.search(marker, pr.get("body") or "")
    ]
    if len(matches) > 1:
        raise RuntimeError("Ambiguous counterpart PR")
    return matches[0] if matches else None


def choose_branch(source, pr, target, refs):
    if target:
        return branch_name(target)
    name = branch_name(pr)
    # Don't take over an unrelated branch, even when its name is identical.
    if (name.casefold() in {"master", "develop", "main", "head"}
            or name.startswith(("refs/", "sync/", "-"))
            or any(ref == name or ref.startswith(name + "/") or name.startswith(ref + "/")
                   for ref in refs)):
        return f"sync/{source}-pr-{pr['number']}"
    return name


class Repository:
    def __init__(self, directory, url, username, token):
        self.directory = directory
        self.auth = base64.b64encode(f"{username}:{token}".encode()).decode()
        directory.mkdir()
        self.git("init", "-q")
        self.git("remote", "add", "origin", url)

    def git(self, *args, data=None):
        env = {"PATH": os.environ["PATH"], "GIT_TERMINAL_PROMPT": "0"}
        if args[0] in {"fetch", "push", "ls-remote"}:
            env.update(GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="http.extraheader",
                       GIT_CONFIG_VALUE_0="Authorization: Basic " + self.auth)
        result = subprocess.run(["git", *args], input=data, capture_output=True,
                                cwd=self.directory, env=env)
        if result.returncode:
            if args[0] in {"fetch", "push", "ls-remote"}:
                raise RuntimeError(f"Remote git {args[0]} failed")
            raise RuntimeError(f"git {args[0]} failed: {result.stderr.decode(errors='replace')}")
        return result.stdout

    def text(self, *args):
        return self.git(*args).decode().strip()

    def branches(self):
        lines = self.text("ls-remote", "--heads", "origin").splitlines()
        return {ref.removeprefix("refs/heads/"): sha for sha, ref in
                (line.split("\t") for line in lines)}

    def tree(self, revision):
        return {name: entry for record in self.git("ls-tree", "-rz", revision).decode().split("\0")
                if record for entry, name in [record.split("\t", 1)]}


def source_diff(repo, pr, source, merged, manifest):
    head = pr["head"]["sha"]
    if not re.fullmatch(SHA, head):
        raise ValueError("Invalid PR head SHA")
    if merged and source == "gitea":
        end = pr["merge_commit_sha"]
        repo.git("fetch", "--quiet", "--no-tags", "--depth=2", "origin", end)
        start = end + "^1"
    else:
        # Fetch from the configured repository only. Never use a contributor URL.
        end = head
        base = pr["base"]["sha"]
        if not re.fullmatch(SHA, base):
            raise ValueError("Invalid PR base SHA")
        repo.git("fetch", "--quiet", "--no-tags", "origin",
                 pr["merge_commit_sha"] if merged else base, head)
        if merged:
            # A merge commit's first parent is the pre-merge public base.
            commit = pr["merge_commit_sha"]
            parents = repo.text("show", "-s", "--format=%P", commit).split()
            if len(parents) == 2 and parents[1] == head:
                return filtered_diff(repo, parents[0], commit, manifest, source), commit
            base = parents[0]
        start = repo.text("merge-base", base, head)
    return filtered_diff(repo, start, end, manifest, source), end


def filtered_diff(repo, start, end, manifest, source):
    config = manifest["export"]
    names = repo.git("diff", "--name-only", "--no-renames", "-z", start, end).decode().split("\0")
    paths = [path for path in names if path]
    if config["metadataPath"] in paths:
        raise ValueError("Generated export provenance cannot be changed by a PR")
    export.validate_sensitive_paths(paths, config)
    for name in paths:
        path = PurePosixPath(name)
        if any(item.match(pattern) for pattern in manifest["excludedPaths"]
               for item in (path, *path.parents)):
            raise ValueError("Change outside the public core boundary")
    ignored = config["excludedPaths"] + config["preservePaths"]
    if source == "github" and any(name in ignored for name in paths):
        raise ValueError("Public contribution changes a reserved file")
    return repo.git("diff", "--binary", "--full-index", "--no-renames", "--no-ext-diff",
                    start, end, "--", ".", *[f":(exclude){name}" for name in ignored])


def prepare_tree(target, base, patch, source_repo, snapshot, manifest, checkpoint):
    target.git("read-tree", base)
    if patch:
        target.git("apply", "--cached", "--3way", "--whitespace=nowarn", "-", data=patch)
    tree = target.text("write-tree")
    if tree == target.text("rev-parse", base + "^{tree}"):
        return None
    entries = target.tree(tree)
    if any(not value.startswith(("100644 ", "100755 ")) for value in entries.values()):
        raise ValueError("Unsupported entry in synchronized tree")
    # A per-PR delta must never claim other pending contributions were exported.
    if checkpoint:
        config = manifest["export"]
        path = config["metadataPath"]
        ignored = {*config["preservePaths"], *config["excludedPaths"], path}

        def content(files):
            return {k: v for k, v in files.items() if k not in ignored}

        if content(entries) == content(source_repo.tree(snapshot)):
            provenance = {"schemaVersion": 1, "sourceRepository": manifest["publicRepository"],
                          "sourceCommit": snapshot}
            blob = target.git("hash-object", "-w", "--stdin",
                              data=(json.dumps(provenance, indent=2) + "\n").encode()).decode().strip()
            target.git("update-index", "--add", "--cacheinfo", "100644", blob, path)
            tree = target.text("write-tree")
    return tree


def publish(repo, branch, expected, base, tree, title, source, number):
    ref = "refs/heads/" + branch
    repo.git("check-ref-format", ref)
    actor = source + "-sync[bot]"
    trailer = f"AnyFlows-Sync: {source}/{number}"
    if expected:
        repo.git("fetch", "--quiet", "--no-tags", "origin", ref)
        if (repo.text("rev-parse", "FETCH_HEAD") != expected
                or repo.text("show", "-s", "--format=%an", expected) != actor
                or repo.text("show", "-s", "--format=%B", expected).splitlines()[-1:] != [trailer]):
            raise RuntimeError("Refusing to overwrite a changed or independently maintained branch")
        if repo.text("rev-parse", expected + "^{tree}") == tree:
            return
    repo.git("config", "user.name", actor)
    repo.git("config", "user.email", actor + "@users.noreply.github.com")
    commit = repo.text("commit-tree", tree, "-p", base, "-m", title, "-m", trailer)
    repo.git("push", "--quiet", f"--force-with-lease={ref}:{expected}", "origin", f"{commit}:{ref}")


def synchronize(source, number, apis, repos, urls, credentials, directory):
    other = "github" if source == "gitea" else "gitea"
    src, dst = apis[source], apis[other]
    path = f"/repos/{repos[source]}/pulls/{number}"
    pr = src.request("GET", path)
    if pr["number"] != number or pr["base"]["ref"] != BASE[source] or is_mirror(pr, source):
        return
    merged = bool(pr.get("merged") or pr.get("merged_at"))
    if not merged and (pr["head"].get("repo") or {}).get("full_name") != repos[source]:
        return
    if merged != bool(os.environ.get("MERGED_SHA")):
        return
    revision = pr["merge_commit_sha"] if merged else pr["head"]["sha"]
    if not re.fullmatch(SHA, revision) or (merged and revision != os.environ["MERGED_SHA"]):
        raise ValueError("Unexpected source revision")
    endpoint = f"/repos/{repos[other]}/pulls"
    page = ("per_page", 100) if other == "github" else ("limit", 50)
    pulls = dst.pages(endpoint + "?state=all", *page)
    target = find_target(pulls, source, number, repos[other], BASE[other])
    if target and (target.get("merged") or target.get("merged_at")):
        return
    if target:
        owner = dst.request("GET", "/user")["login"]
        if target["user"]["login"].casefold() != owner.casefold():
            raise RuntimeError("Counterpart PR is not owned by the sync account")
    if not merged and pr["state"] == "closed":
        if target and target["state"] == "open":
            dst.request("PATCH", f"{endpoint}/{target['number']}", {"state": "closed"})
        return
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    src_git = Repository(directory / "source", urls[source] + ".git", *credentials[source])
    dst_git = Repository(directory / "target", urls[other] + ".git", *credentials[other])
    refs = dst_git.branches()
    branch = choose_branch(source, pr, target, refs)
    expected = refs.get(branch, "")
    if branch.casefold() in {"main", "master", "develop", "head"} or (expected and not target):
        raise RuntimeError("Destination branch is reserved or already in use")
    if expected and target["head"]["sha"] != expected:
        raise RuntimeError("Destination branch changed during synchronization")
    base = refs[BASE[other]]
    dst_git.git("fetch", "--quiet", "--no-tags", "origin", base)
    patch, snapshot = source_diff(src_git, pr, source, merged, manifest)
    tree = prepare_tree(dst_git, base, patch, src_git, snapshot, manifest, merged and source == "gitea")
    latest = src.request("GET", path)
    if (any(latest.get(key) != pr.get(key) for key in ("state", "title", "body", "merged_at", "merged"))
            or latest["head"]["sha"] != pr["head"]["sha"]
            or latest["base"]["ref"] != BASE[source]):
        print("Superseded source event")
        return
    if tree is None:
        if target and target["state"] == "open":
            dst.request("PATCH", f"{endpoint}/{target['number']}", {"state": "closed"})
        return
    payload = metadata(pr, source, repos[source], urls[source], revision)
    publish(dst_git, branch, expected, base, tree, payload["title"], source, number)
    if target:
        if target["state"] == "closed":
            payload["state"] = "open"
        if any(target.get(k) != v for k, v in payload.items()):
            dst.request("PATCH", f"{endpoint}/{target['number']}", payload)
    else:
        dst.request("POST", endpoint, {**payload, "head": branch, "base": BASE[other]})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", choices=BASE)
    parser.add_argument("number", type=int)
    args = parser.parse_args()
    if args.number < 1:
        parser.error("Invalid PR number")
    repos = {"github": "ChuqiCloud/AnyFlows", "gitea": os.environ["GITEA_REPOSITORY"]}
    base = os.environ["GITEA_BASE_URL"].rstrip("/")
    urls = {"github": "https://github.com/" + repos["github"], "gitea": base + "/" + repos["gitea"]}
    credentials = {"github": ("x-access-token", os.environ["GITHUB_TOKEN"]),
                   "gitea": (os.environ.get("GITEA_USERNAME", "x-access-token"), os.environ["GITEA_TOKEN"])}
    apis = {"github": comments.Api("https://api.github.com", credentials["github"][1], "Bearer"),
            "gitea": comments.Api(base + "/api/v1", credentials["gitea"][1], "token")}
    with tempfile.TemporaryDirectory() as directory:
        synchronize(args.source, args.number, apis, repos, urls, credentials, Path(directory))


if __name__ == "__main__":
    main()
