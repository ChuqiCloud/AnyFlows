"""Exercise both directions with real Git repositories and in-memory PR endpoints."""

from importlib.util import module_from_spec, spec_from_file_location
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch


SPEC = spec_from_file_location("pr_sync", Path(__file__).parents[1] / "sync-pr-branch.py")
SYNC = module_from_spec(SPEC)
SPEC.loader.exec_module(SYNC)


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args], text=True).strip()


class Api:
    def __init__(self, name, repo):
        self.name = name
        self.repo = repo
        self.pulls = {}

    def pages(self, *_):
        for pr in self.pulls.values():
            pr["head"]["sha"] = git(self.repo, "rev-parse", pr["head"]["ref"])
        return list(self.pulls.values())

    def request(self, method, path, body=None):
        if path == "/user":
            return {"login": "bot"}
        if method == "POST":
            number = len(self.pulls) + 1
            self.pulls[number] = {
                **body, "state": "open", "number": number, "user": {"login": "bot"},
                "head": {"ref": body["head"], "repo": {"full_name": self.name}},
                "base": {"ref": body["base"]},
            }
            return self.pulls[number]
        pr = self.pulls[int(path.split("/")[-1])]
        if method == "PATCH":
            pr.update(body)
        return pr


class BranchSyncTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        self.names = {key: f"{key}/project" for key in SYNC.BASE}
        self.urls = {key: str(root / key) for key in SYNC.BASE}
        self.apis = {}
        for key, base in SYNC.BASE.items():
            repo = root / (key + ".git")
            repo.mkdir()
            git(repo, "init", "-q", "-b", base)
            git(repo, "config", "user.name", "ci")
            git(repo, "config", "user.email", "ci@example.invalid")
            self.commit(repo, "initial")
            self.apis[key] = Api(self.names[key], repo)

    def commit(self, repo, content, name="data"):
        (repo / name).write_text(content + "\n", encoding="utf-8")
        git(repo, "add", ".")
        git(repo, "commit", "-q", "-m", "update")
        return git(repo, "rev-parse", "HEAD")

    def create(self, src, number=17, branch="fix/example"):
        api = self.apis[src]
        base = SYNC.BASE[src]
        git(api.repo, "checkout", "-qb", branch, base)
        api.pulls[number] = {
            "number": number, "title": "修复", "body": "说明", "state": "open",
            "head": {"ref": branch, "sha": self.commit(api.repo, "one", "data" if number == 17 else "other"),
                     "repo": {"full_name": api.name}},
            "base": {"ref": base, "sha": git(api.repo, "rev-parse", base)},
        }
        return api.pulls[number]

    def sync(self, source, number=17, merge=""):
        with tempfile.TemporaryDirectory() as root, patch.dict(os.environ, MERGED_SHA=merge):
            SYNC.synchronize(source, number, self.apis, self.names, self.urls,
                             {key: ("user", "test") for key in SYNC.BASE}, Path(root))

    def exercise(self, source, dest):
        pr = self.create(source)
        src, dst = self.apis[source], self.apis[dest]
        self.sync(source)
        self.assertEqual(dst.pulls[1]["head"]["ref"], "fix/example")
        self.assertEqual(git(dst.repo, "show", "fix/example:data"), "one")
        self.assertTrue(SYNC.is_mirror(dst.pulls[1], dest))
        self.sync(dest, 1)
        self.assertEqual(len(src.pulls), 1)
        pr["head"]["sha"] = self.commit(src.repo, "two")
        pr["title"] = "修复更新"
        self.sync(source)
        self.assertEqual(git(dst.repo, "show", "fix/example:data"), "two")
        self.assertEqual(dst.pulls[1]["title"], "修复更新")
        tip = git(dst.repo, "rev-parse", "fix/example")
        self.sync(source)
        self.assertEqual(git(dst.repo, "rev-parse", "fix/example"), tip)
        pr["state"] = "closed"
        self.sync(source)
        self.assertEqual(dst.pulls[1]["state"], "closed")
        pr["state"] = "open"
        self.sync(source)
        self.assertEqual(dst.pulls[1]["state"], "open")
        git(src.repo, "checkout", "-q", SYNC.BASE[source])
        git(src.repo, "merge", "--no-ff", "-qm", "merge", "fix/example")
        sha = git(src.repo, "rev-parse", "HEAD")
        pr.update(merged=True, state="closed", merge_commit_sha=sha)
        if source == "gitea":
            pr["head"].update(ref="refs/pull/17/head", label="fix/example")
        self.sync(source, merge=sha)
        self.assertIn(sha, dst.pulls[1]["body"])
        self.assertEqual(len(dst.pulls), 1)
        self.create(source, 18, "feat/other")
        self.sync(source, 18)
        self.assertEqual(dst.pulls[2]["head"]["ref"], "feat/other")
        self.assertEqual(git(dst.repo, "show", "fix/example:data"), "two")

    def test_export(self):
        self.exercise("gitea", "github")

    def test_import(self):
        self.exercise("github", "gitea")

    def test_existing_independent_branch_is_untouched(self):
        self.create("github")
        repo = self.apis["gitea"].repo
        git(repo, "branch", "fix/example")
        self.sync("github")
        self.assertEqual(git(repo, "show", "fix/example:data"), "initial")
        self.assertEqual(git(repo, "show", "sync/github-pr-17:data"), "one")

    def test_does_not_replace_manual_commits(self):
        self.create("gitea")
        self.sync("gitea")
        repo = self.apis["github"].repo
        git(repo, "checkout", "-q", "fix/example")
        self.commit(repo, "manual")
        git(repo, "checkout", "-q", "main")
        with self.assertRaisesRegex(RuntimeError, "Refusing"):
            self.sync("gitea")
        self.assertEqual(git(repo, "show", "fix/example:data"), "manual")

    def test_private_paths_and_forks(self):
        pr = self.create("gitea")
        src = self.apis["gitea"].repo
        (src / "docs").mkdir()
        pr["head"]["sha"] = self.commit(src, "private", "docs/plugin-capability-expansion.md")
        self.sync("gitea")
        self.assertNotIn("plugin-capability", git(self.apis["github"].repo, "ls-tree", "-r", "fix/example"))
        pr["head"]["sha"] = self.commit(src, "private", "secret.key")
        with self.assertRaisesRegex(SYNC.export.ExportError, "sensitive"):
            self.sync("gitea")
        pr["head"]["repo"]["full_name"] = "fork/project"
        self.sync("gitea")
        self.assertEqual(len(self.apis["github"].pulls), 1)
