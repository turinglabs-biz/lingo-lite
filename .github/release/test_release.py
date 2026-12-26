"""Tests for the release pipeline.

    python3 -B -m unittest discover -s .github/release -v

Each test gets a throwaway git repo and a local HTTP server that plays GitHub,
the infra repo's Deploy apps workflow and the public site. Nothing here can
reach the network, a real repo or the VPS.
"""
import contextlib
import http.server
import io
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest import mock
from importlib.util import module_from_spec, spec_from_file_location

sys.dont_write_bytecode = True

APP = "fixture"
FIXTURE_REPO = "example-team/sample-site"
TITLE = "Sample Site"
DOCKERFILE = "FROM scratch AS build\nCOPY . /site\n"
PREVIOUS_IGNORE = "old-build-output\n"
AUTOMATION = {
    ".github/workflows/release.yml": "name: Fixture release\n",
    ".github/workflows/test.yml": "name: Fixture test\n",
    ".github/workflows/e2e.yml": "name: Fixture browser test\n",
    ".github/release/config.json": "{}\n",
    ".github/release/release.py": "# Fixture helper\n",
    ".github/release/test_release.py": "# Fixture suite\n",
    ".github/release/README.md": "# Fixture runbook\n",
}
REVIEWED_IGNORE = PREVIOUS_IGNORE + "".join(path + "\n" for path in AUTOMATION)


def blob_id(contents):
    return subprocess.check_output(["git", "hash-object", "--stdin"], input=contents.encode()).decode().strip()


FIXTURE_CONFIG = {
    "app": APP, "infra_repo": "example-team/fixture-infra", "infra_workflow": "deploy-apps.yml",
    "baseline_tag": "v1.0.0", "public_urls": ["https://site.test/"], "public_title": TITLE,
    "non_runtime_paths": list(AUTOMATION),
    "reviewed_build_context": {
        "dockerfile_blob": blob_id(DOCKERFILE),
        "previous_dockerignore_blob": blob_id(PREVIOUS_IGNORE),
        "dockerignore_blob": blob_id(REVIEWED_IGNORE),
    },
}


# Load the vendored code with a fixture config even when run inside an app repo.
with tempfile.TemporaryDirectory() as directory:
    helper = pathlib.Path(directory) / "release.py"
    shutil.copyfile(pathlib.Path(__file__).with_name("release.py"), helper)
    helper.with_name("config.json").write_text(json.dumps(FIXTURE_CONFIG))
    spec = spec_from_file_location("fixture_release", helper)
    release = module_from_spec(spec)
    spec.loader.exec_module(release)

INFRA_URL = "https://github.test/example-team/fixture-infra/actions/runs/"
FAST = {"RETRY_SECONDS": 0, "LOOKUP_SECONDS": 0.05, "CONFIRM_SECONDS": 2, "POLL_SECONDS": 0.01, "DEPLOY_SECONDS": 3,
        "OUTAGE_SECONDS": 1, "SITE_SECONDS": 0.05}


class World(unittest.TestCase):
    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp(prefix="fixture-release-test-")).resolve()
        self.addCleanup(shutil.rmtree, str(self.tmp))
        self.repo = self.tmp / "repo"
        self.repo.mkdir()
        self.gitenv = {"PATH": os.environ.get("PATH", os.defpath), "GIT_CONFIG_GLOBAL": os.devnull,
                       "GIT_CONFIG_NOSYSTEM": "1", "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@test",
                       "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@test"}
        self.git("init", "-q", "--template=")
        self.git("symbolic-ref", "HEAD", "refs/heads/main")
        self.base = self.commit("first", {"index.html": "one", "Dockerfile": DOCKERFILE,
                                          ".dockerignore": PREVIOUS_IGNORE})
        self.git("tag", "-a", "v1.0.0", "-m", "baseline")

        self.writes, self.releases, self.runs, self.faults = [], {}, [], []
        self.outcomes = []       # conclusions of the next deploys; default success
        self.keep_running = False
        self.dispatches = 0      # every dispatch request, answered or not
        self.view = lambda run: run    # what one read of a run shows
        self.listed = lambda run: run  # what the list of runs shows
        self.live = {"/site/": (200, self.page("baseline"), [("Content-Type", "text/html")])}
        self.stuck = False      # public response stays as configured by the test
        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), self.handler())
        threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        url = "http://127.0.0.1:%d" % self.server.server_port
        for name, value in dict(FAST, REPO=str(self.repo), SITES=[url + "/site/"]).items():
            patch = mock.patch.object(release, name, value)
            patch.start()
            self.addCleanup(patch.stop)
        self.env = {"GITHUB_API_URL": url, "GITHUB_SERVER_URL": "https://github.test",
                    "GITHUB_REPOSITORY": FIXTURE_REPO, "GITHUB_TOKEN": "repo-token", "INFRA_TOKEN": "infra-token"}
        self.output, self.summary = self.tmp / "output", self.tmp / "summary"

    # --- git ---

    def git(self, *args):
        return subprocess.run(["git", "-C", str(self.repo)] + list(args), env=self.gitenv, check=True,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.decode().strip()

    def commit(self, message, files):
        for name, text in files.items():
            path = self.repo / name
            if text is None:
                path.unlink()
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text)
        self.git("add", "-A")
        self.git("commit", "-qm", message)
        return self.push()

    def push(self):
        """What a fresh checkout would see as main."""
        self.git("update-ref", "refs/remotes/origin/main", "refs/heads/main")
        return self.git("rev-parse", "HEAD")

    def merge(self, message, *commits):
        """Commits on a branch, merged the way GitHub does it."""
        self.git("checkout", "-qb", "topic")
        for text, files in commits:
            self.commit(text, files)
        self.git("checkout", "-q", "main")
        self.git("merge", "-q", "--no-ff", "-m", message, "topic")
        self.git("branch", "-qD", "topic")
        return self.push()

    def tags(self):
        return {tag: self.git("rev-parse", tag + "^{commit}") for tag in self.git("tag").split()}

    # --- the fake GitHub ---

    def handler(self):
        test = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def answer(self, status, body=b"", headers=()):
                data = body if isinstance(body, bytes) else json.dumps(body).encode()
                self.send_response(status)
                for name, value in headers:
                    self.send_header(name, value)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                if self.path in test.live:
                    assert "Authorization" not in self.headers
                    return self.answer(*test.live[self.path])
                return self.api(None)

            def do_POST(self):
                return self.api(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))

            def api(self, body):
                infra = self.path.startswith("/repos/%s/" % release.INFRA)
                assert infra or self.path.startswith("/repos/%s/" % FIXTURE_REPO), self.path
                assert self.headers["Authorization"] == "Bearer " + ("infra-token" if infra else "repo-token")
                assert self.headers["X-GitHub-Api-Version"] == "2026-03-10"
                path = self.path.split("/", 4)[4]
                test.dispatches += self.command == "POST" and path.endswith("/dispatches")
                fault = next((f for f in test.faults if f["method"] == self.command and f["match"] in path), None)
                if fault:
                    test.faults.remove(fault)
                    if fault.get("before"):
                        fault["before"]()
                    if fault["effect"]:
                        test.serve(self.command, path, body)
                    if fault["status"] is None:  # hang up without an answer
                        self.close_connection = True
                        return None
                    return self.answer(fault["status"], fault["body"], fault["headers"])
                if self.command == "POST":
                    test.writes.append((path, body))
                return self.answer(*test.serve(self.command, path, body))
        return Handler

    def fault(self, method, match, status=None, effect=False, times=1, headers=(), before=None, body=None):
        """Next matching calls fail; with `effect` the server acted on them anyway."""
        self.faults += [dict(method=method, match=match, status=status, effect=effect, headers=headers, before=before,
                             body={"message": "injected"} if body is None else body) for _ in range(times)]

    def serve(self, method, path, body):
        if method == "POST" and path == "git/refs":
            tag = body["ref"][len("refs/tags/"):]
            if tag in self.tags():
                return 422, {"message": "Reference already exists"}
            self.git("tag", tag, body["sha"])
            return 201, {"object": {"type": "commit", "sha": body["sha"]}}
        if path.startswith("git/ref/tags/"):
            tag = path[len("git/ref/tags/"):]
            if tag not in self.tags():
                return 404, {"message": "Not Found"}
            sha = self.git("rev-parse", "refs/tags/" + tag)
            return 200, {"object": {"type": self.git("cat-file", "-t", sha), "sha": sha}}
        if path.startswith("git/tags/"):
            return 200, {"object": {"type": "commit", "sha": self.git("rev-parse", path[9:] + "^{commit}")}}
        if method == "POST" and path == "releases":
            if body["tag_name"] in self.releases:
                return 422, {"message": "already_exists"}
            if body["tag_name"] not in self.tags():
                self.git("tag", body["tag_name"], body["target_commitish"])
            self.releases[body["tag_name"]] = body["body"]
            return 201, {"html_url": "https://github.test/r"}
        if path.startswith("releases/tags/"):
            found = path[len("releases/tags/"):] in self.releases
            return (200, {"html_url": "https://github.test/r"}) if found else (404, {"message": "Not Found"})
        if path == "actions/workflows/deploy-apps.yml/dispatches":
            return 200, self.start_run(body)
        if path.startswith("actions/workflows/deploy-apps.yml/runs?event=workflow_dispatch"):
            return 200, {"workflow_runs": [self.listed(self.shown(run)) for run in reversed(self.runs)]}
        match = re.fullmatch(r"actions/runs/(\d+)", path)
        if match:
            run = self.runs[int(match.group(1)) - 1]
            if run["status"] != "completed" and not self.keep_running:
                self.finish(run)
                return 200, self.view(dict(self.shown(run), status="in_progress", conclusion=None))
            return 200, self.view(self.shown(run))
        raise AssertionError(method + " " + path)

    @staticmethod
    def shown(run):
        return {key: value for key, value in run.items() if key != "inputs"}

    def start_run(self, body):
        """The infra workflow: its run-name and its check of unattended requests."""
        assert body["ref"] == "main" and body["inputs"]["app"] == "fixture"
        inputs = body["inputs"]
        assert self.tags()[inputs["release_tag"]] == inputs["release_sha"]
        assert re.fullmatch(r"[0-9A-Za-z][0-9A-Za-z._-]{0,63}", inputs["request_id"])
        number = len(self.runs) + 1
        self.runs.append({
            "id": number, "status": "queued", "conclusion": None, "run_attempt": 1, "inputs": inputs,
            "html_url": INFRA_URL + str(number), "repository": {"full_name": release.INFRA},
            "path": ".github/workflows/deploy-apps.yml", "event": "workflow_dispatch", "head_branch": "main",
            "head_sha": "c" * 40,
            "display_title": "Deploy {app} {release_tag} {release_sha} [{request_id}]".format(**inputs)})
        return {"workflow_run_id": number, "run_url": "x", "html_url": "x"}

    def finish(self, run):
        run["status"] = "completed"
        run["conclusion"] = self.outcomes.pop(0) if self.outcomes else "success"
        if run["conclusion"] == "success" and not self.stuck:
            self.live["/site/"] = (200, self.page(run["inputs"]["release_sha"]), [("Content-Type", "text/html")])

    @staticmethod
    def page(body, title=TITLE):
        return ('<!doctype html><html><head><title>%s</title></head><body>%s'
                '<script type="module" src="/assets/index-built.js"></script></body></html>'
                % (title, body)).encode()

    # --- the pipeline ---

    def call(self, *args, commit, run_id, attempt=1):
        for path in (self.output, self.summary):
            path.write_text("")
        env = dict(self.env, GITHUB_SHA=commit, GITHUB_RUN_ID=str(run_id), GITHUB_RUN_ATTEMPT=str(attempt),
                   GITHUB_OUTPUT=str(self.output), GITHUB_STEP_SUMMARY=str(self.summary),
                   PATH=self.gitenv["PATH"], GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1")
        out = io.StringIO()
        with mock.patch.dict(os.environ, env, clear=True), contextlib.redirect_stdout(out):
            code = release.main(list(args))
        self.assertNotIn("-token", out.getvalue() + self.summary.read_text())
        self.log = out.getvalue()
        return code

    def pipeline(self, commit, run_id=1, attempt=1, green=True, ok=True):
        """What release.yml does for one push. Returns the tag it released."""
        if not green:
            return None
        code = self.call("release", commit=commit, run_id=run_id, attempt=attempt)
        output = self.output.read_text()
        tag = output[len("tag="):].strip() if output else None
        if code == 0 and tag:
            code = self.call("deploy", tag, commit=commit, run_id=run_id, attempt=attempt)
        self.assertEqual(ok, code == 0, self.log)
        return tag

    def deployed(self):
        return [(run["inputs"]["release_tag"], run["inputs"]["release_sha"]) for run in self.runs]

    def assertUntouched(self):
        self.assertEqual(([], [], {}, {"v1.0.0": self.base}), (self.writes, self.runs, self.releases, self.tags()))


class FirstMerge(World):
    FILES = dict(AUTOMATION, **{".dockerignore": REVIEWED_IGNORE})

    def test_merging_the_automation_does_nothing(self):
        files = self.FILES
        merged = self.merge("Merge pull request #2 from x/y\n\nfeat: automate releases",
                            ("feat: automate fixture releases", files))
        self.assertIsNone(self.pipeline(merged))
        self.assertIn("No release", self.log)
        for name in self.FILES:
            self.assertIn(name, self.log)
        self.assertUntouched()
        # And the first real change afterwards is a patch, whatever that PR was called.
        page = self.commit("fix: copy", {"index.html": "two"})
        self.assertEqual("v1.0.1", self.pipeline(page, 2))
        self.assertEqual([("v1.0.1", page)], self.deployed())

    def test_plan_is_read_only(self):
        page = self.commit("feat: page", {"index.html": "two"})
        self.assertEqual(0, self.call("plan", page, commit="", run_id=0))
        self.assertIn("Release v1.1.0", self.log)
        self.assertUntouched()

    def test_pr_can_show_missing_baseline_but_release_fails(self):
        merged = self.commit("feat: page", {"index.html": "two"})
        self.git("tag", "-d", "v1.0.0")
        self.assertEqual(0, self.call("plan", "--allow-missing-baseline", merged, commit="", run_id=0))
        self.assertIn("Missing baseline v1.0.0", self.summary.read_text())
        self.assertEqual(1, self.call("plan", merged, commit="", run_id=0))
        self.pipeline(merged, ok=False)
        self.assertEqual([], self.writes)

    def test_baseline_records_an_existing_deploy(self):
        self.assertIsNone(self.pipeline(self.base))
        self.assertEqual(0, self.call("deploy", "v1.0.0", commit=self.base, run_id=1))
        self.assertUntouched()

    def test_release_and_deploy_require_a_full_sha(self):
        for args in (("release",), ("deploy", "v1.0.0")):
            self.assertEqual(1, self.call(*args, commit="main", run_id=1))
            self.assertIn("full tested commit SHA", self.log)
        self.assertUntouched()


class RapidMerges(World):
    def test_each_green_merge_is_released_in_order(self):
        commits = [self.commit("fix: %d" % n, {"index.html": "page %d" % n}) for n in range(3)]
        tags = [self.pipeline(commit, n) for n, commit in enumerate(commits)]
        self.assertEqual(["v1.0.1", "v1.0.2", "v1.0.3"], tags)
        self.assertEqual(list(zip(tags, commits)), self.deployed())
        self.assertIn(commits[-1].encode(), self.live["/site/"][1])

    def test_newer_run_first_covers_the_older(self):
        a = self.commit("feat: a", {"index.html": "a"})
        b = self.commit("fix: b", {"index.html": "b"})
        self.assertEqual("v1.1.0", self.pipeline(b, 2))
        self.assertIn("a (", self.releases["v1.1.0"])
        self.assertIsNone(self.pipeline(a, 1))
        self.assertIn("already included in v1.1.0", self.log)
        self.assertEqual([("v1.1.0", b)], self.deployed())
        self.assertIn(b.encode(), self.live["/site/"][1])

    def test_red_commit_goes_out_with_the_next_green_one(self):
        a = self.commit("feat: a", {"index.html": "a"})
        b = self.commit("docs: b", {"README.md": "b"})
        self.assertIsNone(self.pipeline(a, 1, green=False))
        self.assertEqual("v1.1.0", self.pipeline(b, 2))
        self.assertEqual([("v1.1.0", b)], self.deployed())

    def test_red_newest_does_not_hold_back_the_older(self):
        a = self.commit("fix: a", {"index.html": "a"})
        b = self.commit("fix: b", {"index.html": "b"})
        self.assertEqual("v1.0.1", self.pipeline(a, 1))
        self.pipeline(b, 2, green=False)
        self.assertIn(a.encode(), self.live["/site/"][1])
        c = self.commit("fix: c", {"tests/x.py": "c"})
        self.assertEqual("v1.0.2", self.pipeline(c, 3))
        self.assertEqual(b, self.git("rev-parse", c + "^"))
        self.assertEqual([("v1.0.1", a), ("v1.0.2", c)], self.deployed())

    def test_failed_deploy_does_not_block_the_next_release(self):
        a = self.commit("fix: a", {"index.html": "a"})
        b = self.commit("fix: b", {"index.html": "b"})
        self.outcomes = ["failure"]
        self.pipeline(a, 1, ok=False)
        self.assertEqual("v1.0.2", self.pipeline(b, 2))
        self.assertIn(b.encode(), self.live["/site/"][1])


class StaleRuns(World):
    def setUp(self):
        super().setUp()
        self.a = self.commit("fix: a", {"index.html": "a"})
        self.pipeline(self.a, 1)
        self.b = self.commit("fix: b", {"index.html": "b"})
        self.pipeline(self.b, 2)
        self.before = len(self.runs), len(self.writes)

    def assertNothingSent(self):
        self.assertEqual(self.before, (len(self.runs), len(self.writes)))
        self.assertIn(self.b.encode(), self.live["/site/"][1])

    def test_whole_run_again(self):
        self.assertIsNone(self.pipeline(self.a, 1, 2))
        self.assertNothingSent()

    def test_deploy_job_again(self):
        self.assertEqual(0, self.call("deploy", "v1.0.1", commit=self.a, run_id=1, attempt=2))
        self.assertIn("v1.0.2 is newer", self.log)
        self.assertNothingSent()

    def test_current_release_again(self):
        self.assertEqual("v1.0.2", self.pipeline(self.b, 2, 2))
        self.assertIn("already deployed", self.log)
        self.assertNothingSent()

    def test_rerun_after_a_rollback_does_not_undo_it(self):
        # A healthy prior release has the very same title.
        self.live["/site/"] = (200, self.page(self.a), [("Content-Type", "text/html")])
        self.pipeline(self.b, 2, 2)
        self.assertIn(self.a.encode(), self.live["/site/"][1])
        self.assertEqual(self.before, (len(self.runs), len(self.writes)))

    def test_rollback_refusal_is_reported_and_not_retried(self):
        c = self.commit("fix: c", {"index.html": "c"})
        self.outcomes = ["failure"]  # as the VPS does for a rolled-back release
        self.pipeline(c, 3, ok=False)
        self.assertEqual(self.before[0] + 1, len(self.runs))
        self.assertIn("did not succeed", self.log)


class RuntimeFiles(World):
    def decide(self, files, message="change"):
        return release.plan(self.commit(message, files))

    def test_anything_not_listed_by_name_is_released(self):
        for name in ("index.html", "Dockerfile", ".dockerignore", "nginx.conf", "docs/guide.md", "NOTES.md",
                     "README.md", "package-lock.json", "public/sw.js", "n8n/on-demand/code/new.js", "vite.config.ts",
                     "scripts/build.py", ".github/workflows/other.yml", ".github/release/new.py", "testsuite/a", "new"):
            with self.subTest(name=name):
                start = self.git("rev-parse", "HEAD")
                self.assertEqual("new", self.decide({name: "FROM nginx\nCOPY index.html /\n"}).action)
                self.git("reset", "-q", "--hard", start)

    def test_only_exact_bootstrap_paths_are_exempt(self):
        files = FirstMerge.FILES
        self.assertEqual("none", self.decide(files).action)
        self.assertEqual("new", self.decide({".github/release/another.py": "x"}).action)

    def test_dockerignore_exemption_is_only_for_the_reviewed_addition(self):
        approved = REVIEWED_IGNORE
        self.commit("ci: install release workflow", {".dockerignore": approved})
        self.git("tag", "v1.0.1")
        self.assertEqual([".dockerignore"], self.decide({".dockerignore": "public/\n"}).files)
        self.git("tag", "v1.0.2")
        self.assertEqual([".dockerignore"], self.decide({".dockerignore": approved}).files)
        self.git("tag", "v1.0.3")
        self.assertEqual([".dockerignore"], self.decide({".dockerignore": None}).files)

    def test_unknown_dockerfile_or_specific_ignore_invalidates_review(self):
        for path, contents in (("Dockerfile", DOCKERFILE + "RUN true\n"),
                               ("Dockerfile.dockerignore", ".git\n")):
            with self.subTest(path=path):
                self.git("reset", "-q", "--hard", self.base)
                decision = self.decide(dict(FirstMerge.FILES, **{path: contents}))
                self.assertEqual("new", decision.action)
                self.assertIn(path, decision.files)
                self.assertIn(".dockerignore", decision.files)

    def test_previous_dockerfile_must_be_reviewed_too(self):
        self.commit("earlier Dockerfile", {"Dockerfile": DOCKERFILE + "RUN true\n"})
        self.git("tag", "v1.0.1")
        decision = self.decide(dict(FirstMerge.FILES, Dockerfile=DOCKERFILE))
        self.assertIn(".dockerignore", decision.files)

    def test_the_dockerfile_overrules_the_list(self):
        path = ".github/release/README.md"
        for copy in ("COPY . /x", "COPY ./ /x", "COPY .github /x", "COPY */release/*.md /x",
                     'COPY [".github/release/README.md", "/x"]',
                     "ADD .github/release/R?ADME.md /x", "COPY $FILE /x",
                     "COPY <<EOF /x\nhi\nEOF", "RUN --mount=type=bind,target=/s cp /s/a /x",
                     "ONBUILD COPY a /x", "# escape=`\nCOPY index.html /x"):
            with self.subTest(copy=copy):
                self.git("reset", "-q", "--hard", self.base)
                self.git("tag", "-f", "v1.0.1", self.base)
                changed = self.decide({"Dockerfile": "FROM nginx\n" + copy + "\n"})
                self.assertIn("Dockerfile", changed.files)
                self.git("tag", "-f", "v1.0.1")
                self.assertEqual("new", self.decide({path: copy}).action)
        self.git("reset", "-q", "--hard", self.base)
        self.commit("x", {"Dockerfile": "FROM nginx\n# COPY . /x\nCOPY --from=a .github /x\nCOPY index.html /x\n"})
        self.git("tag", "-f", "v1.0.1")
        self.assertEqual("none", self.decide({path: "other"}).action)

    def test_missing_dockerfile_is_not_harmless(self):
        self.commit("x", {"Dockerfile": None})
        self.git("tag", "-f", "v1.0.1")
        self.assertEqual("new", self.decide({".github/release/README.md": "x"}).action)

    def test_renames_count_on_both_ends(self):
        target = ".github/release/README.md"
        (self.repo / target).parent.mkdir(parents=True)
        self.git("mv", "index.html", target)
        self.assertEqual("new", self.decide({}).action)

    def test_change_and_revert_is_nothing(self):
        self.commit("feat: a", {"index.html": "a"})
        self.assertEqual("none", self.decide({"index.html": "one"}).action)


class Versions(World):
    def test_bumps(self):
        for message, version in (
                ("fix: a", "v1.0.1"), ("Update the copy", "v1.0.1"), ("docs: a", "v1.0.1"), ("feature: a", "v1.0.1"),
                ("feat: a", "v1.1.0"), ("Feat(page): a", "v1.1.0"), ("feat!: a", "v2.0.0"), ("fix(x)!: a", "v2.0.0"),
                ("fix: a\n\nBREAKING CHANGE: b", "v2.0.0"), ('Revert "feat!: a"', "v1.0.1"),
                ("Page (#4)\n\n* feat: a\n\n* fix: b", "v1.1.0"), ("Page\n\n* feat: a", "v1.0.1")):
            with self.subTest(message=message):
                commit = self.commit(message, {"index.html": message})
                self.assertEqual(("new", version), release.plan(commit)[:2])
                self.git("reset", "-q", "--hard", "v1.0.0")

    def test_merge_commits(self):
        plain = "Merge pull request #7 from x/y"
        merged = self.merge(plain, ("wip", {"index.html": "a"}), ("feat: b", {"index.html": "b"}))
        self.assertEqual("v1.1.0", self.pipeline(merged, 1))
        self.assertIn("### Features\n\n- feat: b (", self.releases["v1.1.0"])
        self.assertIn("- wip (", self.releases["v1.1.0"])
        merged = self.merge(plain + "\n\nfeat: title", ("wip", {"index.html": "c"}))
        self.assertEqual("v1.2.0", self.pipeline(merged, 2))
        self.assertIn("- feat: title (#7) (", self.releases["v1.2.0"])

    def test_only_commits_that_touch_the_site_count(self):
        self.commit("feat!: new pipeline", {".github/release/release.py": "x",
                                           ".dockerignore": REVIEWED_IGNORE})
        commit = self.commit("fix: typo", {"index.html": "a"})
        self.assertEqual("v1.0.1", self.pipeline(commit))
        self.assertNotIn("pipeline", self.releases["v1.0.1"])

    def test_numeric_order_and_foreign_tags(self):
        for tag in ("v1.9.0", "v1.10.0", "v1.11", "v01.20.0", "v9.0.0-rc1", "9.0.0"):
            self.git("tag", tag, self.base)
        self.assertEqual("v1.10.1", release.plan(self.commit("fix: a", {"index.html": "a"})).tag)

    def test_changelog_is_inert(self):
        self.pipeline(self.commit("fix: <img> @octocat", {"index.html": "a"}))
        notes = self.releases["v1.0.1"]
        self.assertNotIn("<img", notes)
        self.assertNotIn("@octocat", notes)
        self.assertIn("https://github.test/%s/compare/v1.0.0...v1.0.1" % FIXTURE_REPO, notes)

    def test_refuses_without_a_clear_history(self):
        stray = self.commit("fix: a", {"index.html": "a"})
        self.git("update-ref", "refs/remotes/origin/main", self.base)
        self.pipeline(stray, ok=False)
        self.assertIn("not on main", self.log)
        self.git("tag", "v2.0.0", stray)
        self.git("reset", "-q", "--hard", self.base)
        self.pipeline(self.commit("fix: b", {"index.html": "b"}), ok=False)
        self.assertIn("diverged", self.log)
        self.git("tag", "-d", "v1.0.0", "v2.0.0")
        self.pipeline(self.push(), ok=False)
        self.assertIn("Missing baseline v1.0.0", self.log)
        self.assertEqual([], self.writes)


class Publishing(World):
    def setUp(self):
        super().setUp()
        self.a = self.commit("fix: a", {"index.html": "a"})

    def test_lost_answers_create_everything_once(self):
        self.fault("POST", "git/refs", effect=True)
        self.fault("POST", "releases", 502, effect=True)
        self.assertEqual("v1.0.1", self.pipeline(self.a))
        self.assertEqual({"v1.0.0": self.base, "v1.0.1": self.a}, self.tags())
        self.assertEqual(["v1.0.1"], list(self.releases))
        self.assertEqual([("v1.0.1", self.a)], self.deployed())

    def test_requests_that_never_arrived_are_repeated(self):
        self.fault("POST", "git/refs", 503, times=2)
        self.fault("POST", "releases")
        self.fault("GET", "releases/tags", 429, headers=[("Retry-After", "0")])
        self.assertEqual("v1.0.1", self.pipeline(self.a))

    def test_crash_before_the_release_is_resumed(self):
        self.fault("POST", "releases", 500, times=3)
        self.pipeline(self.a, ok=False)
        self.assertEqual(([], {}), (self.runs, self.releases))
        self.assertEqual("v1.0.1", self.pipeline(self.a, attempt=2))
        self.assertEqual([("v1.0.1", self.a)], self.deployed())

    def test_overtaken_crash_still_gets_its_changelog_but_no_deploy(self):
        self.fault("POST", "releases", 500, times=3)
        self.pipeline(self.a, 1, ok=False)
        b = self.commit("fix: b", {"index.html": "b"})
        self.assertEqual("v1.0.2", self.pipeline(b, 2))
        self.assertIsNone(self.pipeline(self.a, 1, 2))
        self.assertEqual({"v1.0.1", "v1.0.2"}, set(self.releases))
        self.assertEqual([("v1.0.2", b)], self.deployed())

    def test_version_taken_by_another_commit(self):
        self.fault("POST", "git/refs", 422, before=lambda: self.git("tag", "v1.0.1", self.base))
        self.pipeline(self.a, ok=False)
        self.assertIn("nothing was deployed", self.log)
        self.assertEqual(([], {}), (self.runs, self.releases))

    def test_release_creation_keeps_exact_sha_if_the_tag_was_deleted(self):
        self.commit("fix: later push", {"index.html": "b"})
        self.fault("POST", "releases", 201, effect=True, before=lambda: self.git("tag", "-d", "v1.0.1"))
        self.assertEqual("v1.0.1", self.pipeline(self.a))
        self.assertEqual(self.a, self.tags()["v1.0.1"])
        self.assertEqual([("v1.0.1", self.a)], self.deployed())

    def test_ref_retarget_during_publishing_blocks_dispatch(self):
        self.fault("POST", "releases", 201, effect=True,
                   before=lambda: self.git("tag", "-f", "v1.0.1", self.base))
        self.assertIsNone(self.pipeline(self.a, ok=False))
        self.assertIn("changed while publishing", self.log)
        self.assertEqual([], self.runs)

    def test_refusal_is_visible_and_the_next_commit_covers_it(self):
        b = self.commit("ci: x", {".github/workflows/test.yml": "x"})
        self.fault("POST", "git/refs", 403)
        self.pipeline(self.a, 1, ok=False)
        self.assertIn("newer commit's run releases both", self.log)
        self.assertEqual([], self.writes)
        self.assertEqual("v1.0.1", self.pipeline(b, 2))
        self.assertIn(b.encode(), self.live["/site/"][1])


class Deploying(World):
    def setUp(self):
        super().setUp()
        self.a = self.commit("fix: a", {"index.html": "a"})
        self.assertEqual(0, self.call("release", commit=self.a, run_id=5))
        self.name = "Deploy fixture v1.0.1 %s" % self.a

    def deploy(self, ok=True, attempt=1):
        code = self.call("deploy", "v1.0.1", commit=self.a, run_id=5, attempt=attempt)
        self.assertEqual(ok, code == 0, self.log)

    def titles(self):
        return [run["display_title"] for run in self.runs]

    def test_receipt(self):
        self.deploy()
        self.assertEqual([self.name + " [fixture-5-1]"], self.titles())
        summary = self.summary.read_text()
        for text in (self.name + " [fixture-5-1]", INFRA_URL + "1", "**success**", "Infrastructure deployment succeeded for v1.0.1", "Public app health passed"):
            self.assertIn(text, summary)

    def test_receipt_for_a_different_release_is_rejected(self):
        start = self.start_run

        def wrong_receipt(body):
            receipt = start(body)
            self.runs[-1]["display_title"] = self.name.replace(self.a, self.base)
            return receipt

        with mock.patch.object(self, "start_run", wrong_receipt):
            self.deploy(ok=False)
        self.assertIn("does not match", self.log)

    def test_lost_answer_is_found_not_repeated(self):
        for status in (None, 502):
            with self.subTest(status=status):
                self.runs.clear()
                self.fault("POST", "dispatches", status, effect=True)
                self.deploy()
                self.assertEqual([self.name + " [fixture-5-1]"], self.titles())

    def test_lost_request_is_repeated_unchanged(self):
        self.fault("POST", "dispatches", times=2)
        self.deploy()
        self.assertEqual([self.name + " [fixture-5-1]"], self.titles())

    def test_gives_up_after_three(self):
        self.fault("POST", "dispatches", 500, times=9)
        self.deploy(ok=False)
        self.assertEqual(6, len(self.faults))
        self.assertIn("may still start late", self.log)

    def test_request_that_shows_up_late_is_adopted_by_the_next_attempt(self):
        self.fault("POST", "dispatches", 500, times=3)
        self.deploy(ok=False)
        self.faults.clear()
        self.start_run({"ref": "main", "inputs": {"app": "fixture", "release_tag": "v1.0.1",
                                                  "release_sha": self.a, "request_id": "fixture-5-1"}})
        self.deploy(attempt=2)
        self.assertEqual([self.name + " [fixture-5-1]"], self.titles())

    def test_duplicates_are_all_followed(self):
        def arrives_late():
            self.start_run(dict(ref="main", inputs=dict(app="fixture", release_tag="v1.0.1", release_sha=self.a,
                                                        request_id="fixture-5-1")))
        self.fault("POST", "dispatches", 500)
        real, calls = release.deploy_runs, []

        def lookup(name, token):
            calls.append(name)
            found = real(name, token)
            if len(calls) == 2:  # after we looked, before we send again
                self.fault("POST", "dispatches", None, effect=True, before=arrives_late)
            return found
        with mock.patch.object(release, "deploy_runs", lookup), mock.patch.object(release, "LOOKUP_SECONDS", 0):
            self.deploy()
        self.assertEqual([self.name + " [fixture-5-1]"] * 2, self.titles())
        self.assertIn("run 1 attempt", self.log)
        self.assertIn("run 2 attempt", self.log)

    def test_clear_refusals_are_final(self):
        for status in (401, 403, 404, 422):
            with self.subTest(status=status):
                self.faults.clear()
                self.fault("POST", "dispatches", status, times=2)
                self.deploy(ok=False)
                self.assertEqual(1, len(self.faults))
                self.assertIn("HTTP %d" % status, self.log)
        self.assertEqual([], self.runs)

    def test_rate_limits(self):
        self.fault("POST", "dispatches", 403, headers=[("Retry-After", "0")])
        self.deploy()
        self.runs.clear()
        self.fault("POST", "dispatches", 429, headers=[("Retry-After", "3600")])
        self.deploy(ok=False)
        self.assertIn("rate limit", self.log)
        self.assertEqual([], self.runs)

    def test_existing_runs(self):
        self.deploy()
        self.deploy(attempt=2)  # succeeded before: nothing sent
        self.assertEqual(1, len(self.runs))
        self.runs[0].update(status="in_progress", conclusion=None)
        self.deploy(attempt=2)  # still active: followed
        self.assertEqual(1, len(self.runs))
        self.runs[0].update(conclusion="failure")
        self.deploy(attempt=2)  # failed: a new request, with its own ID
        self.assertEqual([self.name + " [fixture-5-1]", self.name + " [fixture-5-2]"], self.titles())

    def test_other_runs_are_never_mistaken_for_ours(self):
        for title in ("Deploy apps", "Deploy fixture", "Deploy fixture v1.0.1 " + self.base, self.name + "0",
                      "Deploy fixture v1.0.10 " + self.a, "Deploy other-app v1.0.1 " + self.a, self.name + " [bad suffix]"):
            self.runs.append({"id": len(self.runs) + 1, "status": "completed", "conclusion": "success",
                              "display_title": title})
        self.deploy()
        self.assertEqual(self.name + " [fixture-5-1]", self.titles()[-1])

    def test_unsuccessful_deploys_surface_and_are_not_retried(self):
        for outcome in ("failure", "cancelled", "timed_out"):
            with self.subTest(outcome=outcome):
                self.runs.clear()
                self.outcomes = [outcome]
                self.deploy(ok=False)
                self.assertEqual(1, len(self.runs))
                self.assertIn("**%s**" % outcome, self.summary.read_text())
                self.assertIn(INFRA_URL + "1", self.log)

    def test_outage_while_waiting(self):
        self.fault("GET", "actions/runs/1", 502, times=7)
        self.deploy()
        self.runs.clear()
        self.fault("GET", "actions/runs/1", 502, times=2000)
        with mock.patch.object(release, "OUTAGE_SECONDS", 0):
            self.deploy(ok=False)
        self.assertIn("outcome unknown", self.log)

    def test_deploy_that_never_ends(self):
        self.keep_running = True
        with mock.patch.object(release, "DEPLOY_SECONDS", 0.05):
            self.deploy(ok=False)
        self.assertIn("may still deploy", self.log)

    def test_built_html_with_exact_title_passes_without_public_sha(self):
        self.stuck = True
        self.live["/site/"] = (200, self.page("built HTML, no SHA"), [("Content-Type", "text/html")])
        self.deploy()
        self.assertIn("Public health passed", self.summary.read_text())
        self.assertNotIn(self.a.encode(), self.live["/site/"][1])

    def test_public_health_rejects_wrong_title_mime_status_redirect_and_decoys(self):
        self.stuck = True
        html = [("Content-Type", "text/html")]
        for response in (
                (200, self.page(TITLE, "Welcome to nginx!"), html),
                (200, self.page("x", TITLE + " extra"), html),
                (200, self.page("ok"), [("Content-Type", "text/plain")]),
                (503, self.page("ok"), html),
                (302, b"", [("Location", "/elsewhere/")]),
                (200, ("<head><!-- <title>%s</title> --></head>" % TITLE).encode(), html),
                (200, ("<head></head><body><title>%s</title></body>" % TITLE).encode(), html)):
            with self.subTest(response=response[:2]):
                self.runs.clear()
                self.live["/site/"] = response
                self.live["/elsewhere/"] = (200, self.page("redirect target"), html)
                self.deploy(ok=False)
                self.assertIn("although the infrastructure run succeeded", self.log)

    # --- confirming which run is ours ---

    WRONG = {
        "id": 999, "display_title": "Deploy fixture v9.9.9 " + "d" * 40 + " [secret-value]",
        "repository": {"full_name": "secret-value/infra"}, "path": ".github/workflows/secret-value.yml",
        "event": "secret-value", "head_branch": "secret-value"}

    def existing_run(self, suffix="", **changes):
        """A run of this release that somebody requested before us."""
        self.start_run({"ref": "main", "inputs": {"app": "fixture", "release_tag": "v1.0.1",
                                                  "release_sha": self.a, "request_id": "x"}})
        self.runs[-1].update(dict({"display_title": self.name + suffix}, **changes))

    def for_reads(self, count, **changes):
        """The first `count` reads of a run show `changes`; None removes a field."""
        left = [count]

        def view(run):
            left[0] -= 1
            run = dict(run, **changes) if left[0] >= 0 else run
            return {key: value for key, value in run.items() if value is not None}
        self.view = view

    def when_completed(self, **changes):
        self.view = lambda run: dict(run, **changes) if run["status"] == "completed" else run

    def assertDispatched(self, count):
        self.assertEqual(count, self.dispatches, self.log)

    def test_details_that_arrive_late_are_waited_for(self):
        for changes in ({"display_title": "Deploy apps"}, {"display_title": None}, {"display_title": ""},
                        {"display_title": ".github/workflows/deploy-apps.yml"}, {"repository": None},
                        {"repository": {}}, {"path": None}, {"event": None}, {"head_branch": None},
                        {"head_sha": None}, {"status": None}, {"id": None}, {key: None for key in self.WRONG}):
            with self.subTest(changes=changes):
                self.runs.clear()
                self.dispatches = 0
                self.for_reads(4, **changes)
                self.deploy()
                self.assertDispatched(1)
                self.assertEqual([self.name + " [fixture-5-1]"], self.titles())
                self.assertEqual(1, self.log.count("waiting for its"))

    def test_run_that_is_not_readable_yet_is_waited_for(self):
        self.fault("GET", "actions/runs/1", 404, times=4)
        self.deploy()
        self.assertDispatched(1)

    def test_late_conclusion_is_waited_for(self):
        reads = []

        def view(run):
            reads.append(run)
            return dict(run, conclusion=None) if len(reads) < 5 else run
        self.view = view
        self.deploy()
        self.assertDispatched(1)
        self.assertIn("waiting for its conclusion", self.log)

    def test_details_that_never_arrive_fail_without_another_request(self):
        for changes in ({"display_title": "Deploy apps"}, {"display_title": None}, {"repository": None},
                        {"path": None}, {"event": None}, {"head_branch": None}, {"head_sha": None}, {"status": None}):
            with self.subTest(changes=changes), mock.patch.object(release, "CONFIRM_SECONDS", 0.05):
                self.runs.clear()
                self.dispatches = 0
                self.for_reads(10 ** 6, **changes)
                self.deploy(ok=False)
                self.assertDispatched(1)
                self.assertIn("could not confirm infrastructure run 1", self.log)
                self.assertIn(list(changes)[0], self.log)
                self.assertNotIn("succeeded", self.log)

    def test_run_that_never_becomes_readable_fails(self):
        self.fault("GET", "actions/runs/1", 404, times=2000)
        with mock.patch.object(release, "CONFIRM_SECONDS", 0.05):
            self.deploy(ok=False)
        self.assertDispatched(1)
        self.assertIn("could not confirm", self.log)

    def test_wrong_identity_is_final_and_says_only_which_field(self):
        for field, value in self.WRONG.items():
            for when in ("first", "completed"):
                with self.subTest(field=field, when=when):
                    self.runs.clear()
                    self.dispatches = 0
                    if when == "first":
                        self.for_reads(1, **{field: value})  # not given a second chance
                    else:
                        self.when_completed(**{field: value})
                    self.deploy(ok=False)
                    self.assertDispatched(1)
                    self.assertIn("unexpected " + field, self.log)
                    self.assertNotIn("secret-value", self.log + self.summary.read_text())
                    self.assertNotIn("Public health passed", self.log)

    def test_run_of_another_request_is_not_our_receipt(self):
        for title in (self.name, self.name + " [fixture-5-2]", self.name + " [fixture-5-1] [x]"):
            with self.subTest(title=title):
                self.runs.clear()
                self.for_reads(1, display_title=title)
                self.deploy(ok=False)
                self.assertIn("unexpected display_title", self.log)

    def test_infra_commit_may_not_change_under_a_run(self):
        self.when_completed(head_sha="d" * 40)
        self.deploy(ok=False)
        self.assertIn("unexpected head_sha", self.log)

    def test_completed_answer_must_be_complete_too(self):
        for field in ("display_title", "event", "conclusion"):
            with self.subTest(field=field), mock.patch.object(release, "CONFIRM_SECONDS", 0.05):
                self.runs.clear()
                self.when_completed(**{field: None})
                self.deploy(ok=False)
                self.assertIn("could not confirm", self.log)

    def test_workflow_path_may_name_main_only(self):
        for ref, ok in (("@main", True), ("@refs/heads/main", True), ("@refs/heads/other", False),
                        ("@refs/tags/main", False)):
            with self.subTest(ref=ref):
                self.runs.clear()
                self.view = lambda run: dict(run, path=run["path"] + ref)
                self.deploy(ok=ok)

    def test_exact_existing_runs_are_adopted(self):
        for suffix in ("", " [fixture-4-1]", " [other]"):  # a person's request has no suffix
            for state in ({}, {"status": "completed", "conclusion": "success"}):
                with self.subTest(suffix=suffix, state=state):
                    self.runs.clear()
                    self.existing_run(suffix, **state)
                    self.deploy()
                    self.assertDispatched(0)
                    self.assertEqual([self.name + suffix], self.titles())

    def test_adopted_run_with_late_details_is_not_requested_again(self):
        self.existing_run()
        self.listed = lambda run: {key: run[key] for key in ("id", "display_title")}
        self.for_reads(4, event=None, path=None)
        self.deploy()
        self.assertDispatched(0)

    def test_completed_run_without_conclusion_is_followed(self):
        self.existing_run(status="completed", conclusion="success")
        self.listed = lambda run: dict(run, conclusion=None)
        self.deploy()
        self.assertDispatched(0)

    def test_adopted_run_must_keep_its_identity(self):
        for changes in ({"display_title": self.name + " [other]"}, {"event": "push"}):
            with self.subTest(changes=changes):
                self.runs.clear()
                self.existing_run()
                self.when_completed(**changes)
                self.deploy(ok=False)
                self.assertDispatched(0)
                self.assertIn("unexpected " + list(changes)[0], self.log)

    def test_same_title_from_elsewhere_is_not_adopted(self):
        for field in ("repository", "path", "event", "head_branch"):
            with self.subTest(field=field):
                self.runs.clear()
                self.dispatches = 0
                self.existing_run(status="completed", conclusion="success", **{field: self.WRONG[field]})
                self.deploy()
                self.assertDispatched(1)
                self.assertIn("run 2 attempt", self.log)
                self.assertNotIn("run 1 attempt", self.log)
                self.assertNotIn("secret-value", self.log)

    def test_untitled_runs_in_the_list_are_harmless(self):
        self.existing_run(display_title=None)
        self.deploy()
        self.assertDispatched(1)
        self.assertIn("run 2 attempt", self.log)

    def test_accepted_request_without_a_usable_id_is_looked_up_not_repeated(self):
        for body in ({}, {"workflow_run_id": None}, {"workflow_run_id": "1"}, {"workflow_run_id": True}, b"{cut"):
            for shows_up in (True, False):
                with self.subTest(body=body, shows_up=shows_up), \
                        mock.patch.object(release, "CONFIRM_SECONDS", 2 if shows_up else 0.05):
                    self.runs.clear()
                    self.dispatches = 0
                    lists = []

                    def listed(run):
                        lists.append(run)
                        # Longer than a lost request is looked for.
                        ready = shows_up and len(lists) > 15
                        return run if ready else dict(run, display_title="Deploy apps")
                    self.listed = listed
                    self.fault("POST", "dispatches", 200, effect=True, body=body)
                    self.deploy(ok=shows_up)
                    self.assertDispatched(1)
                    if not shows_up:
                        self.assertIn("accepted the request, but no run", self.log)

    def test_success_answer_cut_short_is_not_repeated(self):
        real = release.request

        def cut(method, path, token, body=None):
            answer = real(method, path, token, body)
            if method == "POST":
                raise release.Unclear("IncompleteRead", accepted=True)
            return answer
        with mock.patch.object(release, "request", cut):
            self.deploy()
        self.assertDispatched(1)

    def test_tag_and_commit_must_agree(self):
        self.assertEqual(1, self.call("deploy", "v1.0.0", commit=self.a, run_id=5))
        self.assertEqual(2, self.call("deploy", "main", commit=self.a, run_id=5))
        self.assertEqual([], self.runs)


if __name__ == "__main__":
    unittest.main()
