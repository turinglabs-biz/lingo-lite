"""Check the real app's bootstrap in a throwaway git repository."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

KIT = Path(__file__).resolve().parent
ROOT = KIT.parents[1]
CONFIG = KIT / "config.json"


@unittest.skipUnless(CONFIG.exists(), "app config required")
class Bootstrap(unittest.TestCase):
    def setUp(self):
        self.config = json.loads(CONFIG.read_text())
        self.context = self.config["reviewed_build_context"]
        self.paths = self.config["non_runtime_paths"]
        self.work = Path(self.enterContext(tempfile.TemporaryDirectory(prefix="app-release-bootstrap-")))
        self.env = {k: v for k, v in os.environ.items()
                    if not k.startswith(("GIT_", "GITHUB_", "ACTIONS_"))}
        self.env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull,
                        GIT_AUTHOR_NAME="Fixture", GIT_AUTHOR_EMAIL="fixture@example.test",
                        GIT_COMMITTER_NAME="Fixture", GIT_COMMITTER_EMAIL="fixture@example.test")
        self.git("init", "--quiet", "--initial-branch=main", "--template=")

        for file, key in (("Dockerfile", "dockerfile_blob"),
                          (".dockerignore", "previous_dockerignore_blob")):
            blob = self.context[key]
            if blob:
                contents = self.git("cat-file", "blob", blob, repo=ROOT)
                (self.work / file).write_bytes(contents)
        for file in self.config.get("bootstrap_removed_paths", []):
            path = self.work / file
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(self.git("show", self.config["bootstrap_base"] + ":" + file, repo=ROOT))
        self.base = self.commit("baseline")
        self.git("tag", self.config["baseline_tag"])

    def git(self, *args, repo=None):
        return subprocess.check_output(["git", "-C", str(repo or self.work), *args], env=self.env)

    def commit(self, message):
        self.git("add", "-A")
        self.git("commit", "-qm", message)
        sha = self.git("rev-parse", "HEAD").decode().strip()
        self.git("update-ref", "refs/remotes/origin/main", sha)
        return sha

    def cli(self, *args, **env):
        return subprocess.run([sys.executable, "-B", str(KIT / "release.py"), *args],
                              cwd=self.work, env=dict(self.env, **env), check=True,
                              capture_output=True, text=True).stdout

    def review_ignore(self):
        path = self.work / ".dockerignore"
        previous = path.read_bytes().rstrip(b"\n") + b"\n\n" if path.exists() else b""
        current = (previous + b"# Exact release automation inputs\n"
                   + b"".join((path + "\n").encode() for path in self.paths))
        path.write_bytes(current)
        self.assertEqual(self.context["dockerignore_blob"],
                         self.git("hash-object", ".dockerignore").decode().strip())
        # Exercise the actual working-tree bootstrap when it still has the
        # reviewed ignore blob. Later runtime edits use the original fixture.
        current_hash = self.git("hash-object", ".dockerignore", repo=ROOT).decode().strip()
        if current_hash == self.context["dockerignore_blob"]:
            self.assertEqual((ROOT / ".dockerignore").read_bytes(), current)

    def test_actual_workflow_and_kit_bootstrap_skips_release(self):
        self.review_ignore()
        required = {".github/workflows/release.yml", ".github/release/config.json",
                    ".github/release/release.py", ".github/release/test_release.py",
                    ".github/release/test_bootstrap.py", ".github/release/README.md"}
        self.assertLessEqual(required, set(self.paths))
        removed = self.config.get("bootstrap_removed_paths", [])
        for name in self.paths:
            src = ROOT / name
            dst = self.work / name
            if name in removed:
                dst.unlink()
            elif src.exists():
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(src, dst)
            else:
                self.assertNotIn(name, required)
        sha = self.commit("feat: install release workflow")
        self.assertIn("No release", self.cli("plan", "--allow-missing-baseline"))
        output = self.work / "outputs"
        self.assertIn("No release", self.cli("release", GITHUB_SHA=sha, GITHUB_OUTPUT=str(output)))
        self.assertFalse(output.exists())
        self.assertEqual(self.config["baseline_tag"], self.git("tag").decode().strip())

        (self.work / "new-build-input").write_text("future input")
        self.commit("fix: runtime")
        self.assertIn("**Release ", self.cli("plan"))

    def test_release_workflow_push_only_and_scoped(self):
        workflow = (ROOT / ".github/workflows/release.yml").read_text()
        self.assertIn("\non:\n  push:\n    branches: [main]\n\n", workflow)
        self.assertIn("\nconcurrency:\n  group: production-release\n  queue: max\n", workflow)
        self.assertIn("uses: ./.github/workflows/test.yml", workflow)
        self.assertIn("\n  release:\n    needs: test\n", workflow)
        self.assertIn("\n  deploy:\n    needs: release\n    if: needs.release.outputs.tag != ''\n", workflow)
        self.assertEqual(2, workflow.count("ref: ${{ github.sha }}"))
        self.assertEqual(2, workflow.count("persist-credentials: false"))
        self.assertEqual(1, workflow.count("id-token: write"))
        for action in re.findall(r"uses: ([^\s.][^\s]*)", workflow):
            self.assertRegex(action, r"@[0-9a-f]{40}$")
        self.assertIn("repositories: vps-infrastructure\n          permission-actions: write", workflow)
        self.assertNotRegex(workflow, r"workflow_dispatch:|secrets\.|private-key|continue-on-error")
