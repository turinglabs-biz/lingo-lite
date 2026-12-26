#!/usr/bin/env python3
"""Release tested commits using the adjacent config.json. See README.md.

    release.py plan [--allow-missing-baseline] [<commit>]   preview (read-only)
    release.py release                                    tag and publish $GITHUB_SHA
    release.py deploy <tag>                               dispatch the exact release

`release` and `deploy` are meant for .github/workflows/release.yml only.

Every decision comes from git history and the release tags, never from the
order in which runs happen to start, so late and repeated runs are harmless.
"""
import collections
import fnmatch
from html.parser import HTMLParser
import http.client
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

CONFIG = json.loads(Path(__file__).with_name("config.json").read_text(encoding="utf-8"))
APP = CONFIG["app"]
INFRA = CONFIG["infra_repo"]
INFRA_WORKFLOW = CONFIG["infra_workflow"]
BASELINE = CONFIG["baseline_tag"]
SITES = CONFIG["public_urls"]
PUBLIC_TITLE = CONFIG["public_title"]
API_VERSION = "2026-03-10"

# Exact paths only. The optional reviewed Docker context can keep these paths
# out of a broad build-stage copy. Other Dockerfiles use COPY/ADD checks.
NOT_RUNTIME = CONFIG["non_runtime_paths"]
BUILD_CONTEXT = CONFIG.get("reviewed_build_context")

TRIES = 3              # attempts at one API call, including the deploy request
RETRY_SECONDS = 5
MAX_RETRY_AFTER = 60   # longest wait GitHub may ask for before we give up
LOOKUP_SECONDS = 60    # how long an unconfirmed request may take to show up
CONFIRM_SECONDS = 180  # how long an accepted run's details may stay incomplete
POLL_SECONDS = 10
DEPLOY_SECONDS = 3000  # the app token lasts an hour
OUTAGE_SECONDS = 300   # API outage to sit out while a deploy is running
SITE_SECONDS = 60

REPO = os.getcwd()
TAG_RE = re.compile(r"v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)")
SHA_RE = re.compile(r"[0-9a-f]{40}")
PATCH, MINOR, MAJOR = 0, 1, 2

Decision = collections.namedtuple("Decision", "action tag previous reason files")


class ReleaseError(Exception):
    pass


class BaselineMissing(ReleaseError):
    pass


class Unclear(Exception):
    """No usable answer: the request may or may not have taken effect, unless
    `accepted` says a success status arrived before the answer became unusable."""

    def __init__(self, message, accepted=False):
        super().__init__(message)
        self.accepted = accepted


def report(message):
    print(message, flush=True)
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a") as f:
            f.write(message + "\n\n")


# --- git ---------------------------------------------------------------------

def git(*args, ok=(0,)):
    done = subprocess.run(["git", "-C", REPO] + list(args), stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if done.returncode not in ok:
        raise ReleaseError("git %s failed: %s" % (args[0], done.stderr.decode(errors="replace").strip()))
    return done


def git_text(*args):
    return git(*args).stdout.decode(errors="replace").strip()


def is_ancestor(old, new):
    return git("merge-base", "--is-ancestor", old, new, ok=(0, 1)).returncode == 0


def version_key(tag):
    return tuple(int(part) for part in TAG_RE.fullmatch(tag).groups())


def release_tags():
    """[(tag, commit)] of every vX.Y.Z tag, highest version first."""
    found = []
    for line in git_text("for-each-ref", "refs/tags", "--format=%(refname:strip=2)").splitlines():
        if TAG_RE.fullmatch(line):
            found.append((line, git_text("rev-parse", "refs/tags/%s^{commit}" % line)))
    return sorted(found, key=lambda item: version_key(item[0]), reverse=True)


def changed_files(old, new):
    out = git("diff", "--name-only", "--no-renames", "-z", old, new).stdout
    return [name.decode(errors="replace") for name in out.split(b"\0") if name]


# --- what counts as a change to the site -------------------------------------

def copied_sources(dockerfile):
    """Patterns of repo files the image may contain, or None for "any file"
    (also when an instruction isn't one we can read with certainty)."""
    if re.search(r"^\s*#\s*escape\s*=", dockerfile, re.I | re.M):
        return None
    lines = [line for line in dockerfile.splitlines() if not line.lstrip().startswith("#")]
    sources = []
    for line in re.sub(r"\\[ \t]*\n", " ", "\n".join(lines)).replace("\t", " ").splitlines():
        word, _, rest = line.strip().partition(" ")
        word, rest = word.upper(), rest.strip()
        if word == "ONBUILD" or "<<" in line or (word == "RUN" and "--mount" in rest):
            return None
        if word not in ("COPY", "ADD"):
            continue
        from_stage = False
        while rest.startswith("--"):
            flag, _, rest = rest.partition(" ")
            from_stage = from_stage or flag.startswith("--from=")
            rest = rest.strip()
        if from_stage:  # an earlier stage, whose own COPY lines are read too
            continue
        if rest.startswith("["):
            try:
                names = json.loads(rest)
            except ValueError:
                return None
        else:
            names = rest.split()
        if len(names) < 2:
            return None
        for name in names[:-1]:
            name = re.sub(r"^(\./|/)+", "", name).rstrip("/")
            if name in ("", ".") or ".." in name or re.search(r"[$\"'\\]|://", name):
                return None
            sources.append(name)
    return sources


def blob_at(commit, path):
    blob = git("rev-parse", "--verify", "%s:%s" % (commit, path), ok=(0, 128))
    return None if blob.returncode else blob.stdout.decode().strip()


def runtime_test(previous, commit):
    """A function telling whether a path matters to the site at `commit`."""
    dockerfile = blob_at(commit, "Dockerfile")
    reviewed = (BUILD_CONTEXT is not None
                and dockerfile == BUILD_CONTEXT["dockerfile_blob"]
                and blob_at(previous, "Dockerfile") == dockerfile
                and all(blob_at(ref, "Dockerfile.dockerignore") is None for ref in (previous, commit))
                and blob_at(commit, ".dockerignore") == BUILD_CONTEXT["dockerignore_blob"]
                and blob_at(previous, ".dockerignore") in (BUILD_CONTEXT.get("previous_dockerignore_blob"),
                        BUILD_CONTEXT["dockerignore_blob"]))
    sources = None
    if dockerfile is not None:
        contents = git("cat-file", "blob", dockerfile).stdout.decode(errors="replace")
        sources = copied_sources(contents)

    def is_runtime(path):
        if path in ("Dockerfile", "Dockerfile.dockerignore"):
            return True
        if path == ".dockerignore":
            return not reviewed
        if reviewed and path in NOT_RUNTIME:
            return False
        if sources is None:
            return True
        parts = path.split("/")
        prefixes = ["/".join(parts[:n]) for n in range(1, len(parts) + 1)]
        if any(fnmatch.fnmatchcase(prefix, source) for prefix in prefixes for source in sources):
            return True
        return path not in NOT_RUNTIME
    return is_runtime


# --- versions and changelog --------------------------------------------------

def level_of(message):
    """Conventional Commits; anything else is a patch."""
    lines = message.splitlines() or [""]
    headers = [lines[0], pr_title(message) or ""]
    if re.search(r"\(#\d+\)$", lines[0]):  # squash merge: lists its commits
        headers += [line[2:] for line in lines[1:] if line.startswith("* ")]
    level = PATCH
    for header in headers:
        match = re.match(r"([A-Za-z]+)(\([^)]*\))?(!)?: ", header)
        if match and match.group(3):
            return MAJOR
        if match and match.group(1).lower() == "feat":
            level = MINOR
    return MAJOR if re.search(r"^BREAKING[ -]CHANGE: ", message, re.M) else level


def pr_title(message):
    """The title GitHub may put below "Merge pull request #1 from ..."."""
    lines = [line.strip() for line in message.splitlines() if line.strip()]
    number = re.match(r"Merge pull request (#\d+) ", lines[0]) if lines else None
    return "%s (%s)" % (lines[1], number.group(1)) if number and len(lines) > 1 else None


def site_changes(old, new):
    """[(level, title, commit)] of what changed the site, newest first."""
    is_runtime = runtime_test(old, new)

    def touches_site(commit, parents):
        if not parents:
            return True
        return any(is_runtime(path) for path in changed_files(parents[0], commit))

    def commits(*args):
        for commit in git_text("rev-list", *args).splitlines():
            parents = git_text("show", "-s", "--format=%P", commit).split()
            if touches_site(commit, parents):
                yield commit, parents, git_text("show", "-s", "--format=%B", commit)

    changes = []
    for commit, parents, message in commits("--first-parent", "%s..%s" % (old, new)):
        inner = []
        if len(parents) > 1:
            inner = [(level_of(text), text.splitlines()[0] if text else child[:7], child)
                     for child, _, text in commits("--no-merges", "%s..%s" % (parents[0], commit))]
        title = pr_title(message)
        if inner and not title:
            changes += inner
        else:
            level = max([level_of(message)] + [item[0] for item in inner])
            changes.append((level, title or (message.splitlines() or [commit[:7]])[0], commit))
    return changes


def next_version(tag, level):
    major, minor, patch = version_key(tag)
    if level == MAJOR:
        return "v%d.0.0" % (major + 1)
    if level == MINOR:
        return "v%d.%d.0" % (major, minor + 1)
    return "v%d.%d.%d" % (major, minor, patch + 1)


def changelog(previous, tag, commit):
    changes = site_changes(previous, commit)
    text = []
    for heading, wanted in (("Breaking changes", MAJOR), ("Features", MINOR), ("Fixes and other changes", PATCH)):
        items = [item for item in changes if item[0] == wanted]
        if items:
            text.append("### " + heading)
            # Titles are other people's text: no mentions, no HTML.
            text.append("\n".join("- %s (%s)" % (
                title.replace("&", "&amp;").replace("<", "&lt;").replace("@", "@\u200b"), sha[:7])
                for _, title, sha in items))
    text.append("**All changes:** %s/%s/compare/%s...%s" % (
        os.environ.get("GITHUB_SERVER_URL", "https://github.com"), os.environ["GITHUB_REPOSITORY"], previous, tag))
    return "\n\n".join(text)


def plan(commit, must_be_on_main=True):
    commit = git_text("rev-parse", "--verify", commit + "^{commit}")
    if must_be_on_main and not is_ancestor(commit, "refs/remotes/origin/main"):
        raise ReleaseError("%s is not on main" % commit)
    tags = release_tags()
    baseline = dict(tags).get(BASELINE)
    if not baseline:
        raise BaselineMissing("Missing baseline %s. Tag the exact deployed main commit before merging release automation."
                              % BASELINE)
    latest, released = tags[0]
    if not is_ancestor(baseline, released):
        raise ReleaseError("%s is outside the history of %s" % (BASELINE, latest))
    own = next((tag for tag, sha in tags if sha == commit), None)
    if own == BASELINE:
        return Decision("covered", None, None, "%s records the existing deployment" % BASELINE, [])
    if own:
        lower = [tag for tag, _ in tags if version_key(tag) < version_key(own)]
        previous = lower[0] if lower else None
        if own == latest:
            return Decision("resume", own, previous, "this commit already is %s" % own, [])
        return Decision("covered", own, previous, "%s was followed by %s" % (own, latest), [])
    if is_ancestor(commit, released):
        return Decision("covered", None, None, "already included in %s" % latest, [])
    if not is_ancestor(released, commit):
        raise ReleaseError("%s and %s (%s) have diverged; was main rewritten?" % (commit, latest, released))
    files = changed_files(released, commit)
    is_runtime = runtime_test(released, commit)
    runtime = [path for path in files if is_runtime(path)]
    if not runtime:
        return Decision("none", None, latest, "nothing since %s affects the site" % latest, files)
    level = max([item[0] for item in site_changes(released, commit)] or [PATCH])
    return Decision("new", next_version(latest, level), latest, "the site changed since %s" % latest, runtime)


def describe(decision, commit):
    head = {"new": "Release %s" % decision.tag, "resume": "Resume release %s" % decision.tag,
            "covered": "No new release", "none": "No release"}[decision.action]
    text = "**%s** for `%s`: %s." % (head, commit, decision.reason)
    if decision.files:
        text += "\n\n%s:\n\n%s" % (
            "Files that affect the site" if decision.action == "new" else "Changed files, none of which do",
            "\n".join("- `%s`" % path for path in decision.files))
    return text


# --- GitHub API --------------------------------------------------------------

def request(method, path, token, body=None):
    """(status, JSON, headers) of any definite answer; raises Unclear."""
    call = urllib.request.Request(
        os.environ.get("GITHUB_API_URL", "https://api.github.com") + path, method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                 "Content-Type": "application/json", "X-GitHub-Api-Version": API_VERSION,
                 "User-Agent": APP + "-release"})
    status = None
    try:
        try:
            with urllib.request.urlopen(call, timeout=30) as answer:
                status, headers = answer.status, answer.headers
                data = answer.read()
        except urllib.error.HTTPError as error:
            with error:
                status, headers = error.code, error.headers
                data = error.read()
    except (OSError, http.client.HTTPException) as error:
        raise Unclear("%s: %s" % (error.__class__.__name__, error), status is not None and status < 300)
    if status >= 500:
        raise Unclear("HTTP %d" % status)
    try:
        parsed = json.loads(data) if data else {}
    except ValueError:
        if status < 300:
            raise Unclear("HTTP %d with an unreadable body" % status, accepted=True)
        parsed = {}
    return status, parsed, headers


def explain(status, data):
    return "HTTP %d %s" % (status, data.get("message", "") if isinstance(data, dict) else "")


def rate_limit_wait(status, data, headers):
    """Seconds to wait if this is a rate limit, else None. Refuses long waits."""
    limited = status == 429 or (status == 403 and (
        headers.get("Retry-After") or headers.get("X-RateLimit-Remaining") == "0"))
    if not limited:
        return None
    try:
        wait = int(headers.get("Retry-After") or int(headers["X-RateLimit-Reset"]) - time.time())
    except (KeyError, TypeError, ValueError):
        wait = RETRY_SECONDS
    if wait > MAX_RETRY_AFTER:
        raise ReleaseError("GitHub's rate limit asks to wait %d s; re-run the failed jobs later" % wait)
    return max(wait, 0)


def get(path, token):
    """(status, JSON) of a read; safe to repeat, so unclear answers are."""
    problem = None
    for attempt in range(TRIES):
        if attempt:
            time.sleep(RETRY_SECONDS)
        try:
            status, data, headers = request("GET", path, token)
        except Unclear as error:
            problem = str(error)
            continue
        wait = rate_limit_wait(status, data, headers)
        if wait is None:
            return status, data
        problem = explain(status, data)
        time.sleep(wait)
    raise ReleaseError("GET %s: %s (%d attempts)" % (path, problem, TRIES))


def create(path, token, body, existing):
    """POST something that can exist only once. `existing()` reads it back and
    settles every answer that isn't a plain success."""
    for attempt in range(TRIES):
        if attempt:
            time.sleep(RETRY_SECONDS)
        wait = None
        try:
            status, data, headers = request("POST", path, token, body)
            wait = rate_limit_wait(status, data, headers)
            # After a success that can't be read back yet, asking again is safe.
            problem, final = explain(status, data), wait is None and status >= 300
        except Unclear as error:
            problem, final = str(error), False
        found = existing()
        if found:
            return found
        if final:
            break
        time.sleep(wait or 0)
    raise ReleaseError("POST %s: %s" % (path, problem))


# --- release -----------------------------------------------------------------

def remote_tag(home, tag, token):
    """The commit a tag names on GitHub right now, or None."""
    status, data = get("%s/git/ref/tags/%s" % (home, tag), token)
    if status == 404:
        return None
    if status != 200:
        raise ReleaseError("cannot read tag %s: %s" % (tag, explain(status, data)))
    target = data["object"]
    while target["type"] == "tag":
        status, data = get("%s/git/tags/%s" % (home, target["sha"]), token)
        if status != 200:
            raise ReleaseError("cannot read tag %s: %s" % (tag, explain(status, data)))
        target = data["object"]
    return target["sha"]


def publish(decision, commit, token):
    """Make sure the tag and its GitHub Release exist, exactly once."""
    home, tag = "/repos/" + os.environ["GITHUB_REPOSITORY"], decision.tag
    if decision.action == "new":
        try:
            # Creating a ref fails if the name is taken, so no version is reused.
            actual = create(home + "/git/refs", token, {"ref": "refs/tags/" + tag, "sha": commit},
                            lambda: remote_tag(home, tag, token))
        except ReleaseError as error:
            raise ReleaseError(
                "could not create tag %s: %s. If a newer commit on main changed .github/workflows, GitHub "
                "refuses this one; the newer commit's run releases both" % (tag, error))
    else:
        actual = remote_tag(home, tag, token)
    if actual != commit:
        raise ReleaseError("tag %s names %s, not %s; nothing was deployed" % (tag, actual, commit))

    def existing():
        status, data = get("%s/releases/tags/%s" % (home, tag), token)
        if status not in (200, 404):
            raise ReleaseError("cannot read release %s: %s" % (tag, explain(status, data)))
        return data if status == 200 else None

    found = existing()
    if not found:
        body = changelog(decision.previous, tag, commit) if decision.previous else "First release."
        found = create(home + "/releases", token, {
            "tag_name": tag, "target_commitish": commit, "name": tag,
            "body": body, "make_latest": "legacy"}, existing)
    if remote_tag(home, tag, token) != commit:
        raise ReleaseError("tag %s changed while publishing %s; nothing was deployed" % (tag, commit))
    report("Published [%s](%s)." % (tag, found["html_url"]))


def tested_sha():
    commit = os.environ.get("GITHUB_SHA", "")
    if not SHA_RE.fullmatch(commit):
        raise ReleaseError("GITHUB_SHA must be the full tested commit SHA")
    return commit


def cmd_release():
    commit = tested_sha()
    decision = plan(commit)
    report(describe(decision, commit))
    if decision.tag:  # also completes an older release cut short by a crash
        publish(decision, commit, os.environ["GITHUB_TOKEN"])
    if decision.action in ("new", "resume"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write("tag=%s\n" % decision.tag)


# --- deploy ------------------------------------------------------------------

def deploy_runs(name, token):
    """Infra runs for one release, newest first. `name` is what every request
    for it starts with (see run-name in the infra repo's deploy-apps.yml)."""
    path = "/repos/%s/actions/workflows/%s/runs?event=workflow_dispatch&per_page=100" % (INFRA, INFRA_WORKFLOW)
    status, data = get(path, token)
    if status != 200:
        raise ReleaseError("cannot list infrastructure runs: " + explain(status, data))
    if not isinstance(data, dict) or not isinstance(data.get("workflow_runs"), list):
        raise ReleaseError("cannot list infrastructure runs: the answer has no list of runs")
    found = []
    for run in data["workflow_runs"]:
        if not isinstance(run, dict) or not matches_run(run.get("display_title"), name):
            continue
        if not is_run_id(run.get("id")):
            raise ReleaseError("a matching infrastructure run has no usable ID; not requesting another")
        wrong, _ = origin_problems(run)
        if wrong:
            print("ignoring run %d: unexpected %s" % (run["id"], ", ".join(wrong)), flush=True)
        else:  # incomplete is fine here: follow() confirms the rest
            found.append(run)
    return found


def is_run_id(value):
    return type(value) is int and value > 0


def matches_run(title, name):
    return isinstance(title, str) and (title == name or bool(
        re.fullmatch(re.escape(name) + r" \[[0-9A-Za-z][0-9A-Za-z._-]{0,63}\]", title)))


def origin_problems(run):
    """([wrong], [not ready]) names of the fields telling where a run came from."""
    workflow = ".github/workflows/" + INFRA_WORKFLOW
    repository = run.get("repository")
    wrong, pending = [], []
    for field, value, allowed in (
            ("repository", repository.get("full_name") if isinstance(repository, dict) else None, (INFRA,)),
            ("path", run.get("path"), (workflow, workflow + "@main", workflow + "@refs/heads/main")),
            ("event", run.get("event"), ("workflow_dispatch",)),
            ("head_branch", run.get("head_branch"), ("main",))):
        if not isinstance(value, str) or not value:
            pending.append(field)
        elif value not in allowed:
            wrong.append(field)
    return wrong, pending


def run_problems(run, run_id, title, head_sha=None):
    """([wrong], [not ready]) field names of one answer about run `run_id`.

    GitHub can return a new run before its details are filled in, with the
    workflow's own name as the title. Absent details and such a title may still
    change. A title naming some release, or any other contradiction, is final.
    `head_sha` is the infra commit an earlier answer gave for this run, if any."""
    if not isinstance(run, dict):
        return [], ["response"]
    wrong, pending = origin_problems(run)
    if run.get("id") is None:
        pending.append("id")
    elif not is_run_id(run["id"]) or run["id"] != run_id:
        wrong.append("id")
    shown = run.get("display_title")
    if shown != title:
        final = isinstance(shown, str) and re.match(r"Deploy \S+ v[0-9]\S* [0-9a-f]{40}", shown)
        (wrong if final else pending).append("display_title")
    sha = run.get("head_sha")
    if not isinstance(sha, str) or not SHA_RE.fullmatch(sha):
        pending.append("head_sha")
    elif head_sha and sha != head_sha:
        wrong.append("head_sha")
    if not isinstance(run.get("status"), str) or not run["status"]:
        pending.append("status")
    elif run["status"] == "completed" and not run.get("conclusion"):
        pending.append("conclusion")
    return wrong, pending


def request_deploy(tag, commit, name, token):
    """Ask for the deploy; return {ID: title} of the runs that came of it.

    A request whose answer got lost is looked up by its ID before it is sent
    again, unchanged. It could still arrive twice; the infra side then only
    checks the health of what is already running. A request GitHub accepted is
    never sent again, however long its run takes to show up."""
    request_id = "%s-%s-%s" % (APP, os.environ["GITHUB_RUN_ID"], os.environ["GITHUB_RUN_ATTEMPT"])
    title = "%s [%s]" % (name, request_id)
    report("Requesting `%s`" % title)
    path = "/repos/%s/actions/workflows/%s/dispatches" % (INFRA, INFRA_WORKFLOW)
    body = {"ref": "main", "inputs": {"app": APP, "release_tag": tag, "release_sha": commit,
                                      "request_id": request_id}}

    def own_runs():
        return {run["id"]: title for run in deploy_runs(title, token) if run["display_title"] == title}

    for attempt in range(TRIES):
        try:
            status, data, headers = request("POST", path, token, body)
            run_id = data.get("workflow_run_id") if isinstance(data, dict) else None
            if status < 300 and is_run_id(run_id):
                runs = {run_id: title}
                if attempt:  # an earlier copy may have shown up meanwhile
                    runs.update(own_runs())
                return runs
            wait = rate_limit_wait(status, data, headers)
            if wait is not None:
                print("rate limited, waiting %d s" % wait, flush=True)
                time.sleep(wait)
                continue
            if status >= 300:
                raise ReleaseError("the infrastructure repo refused the request: " + explain(status, data))
            problem, accepted = "HTTP %d without a run ID" % status, True
        except Unclear as error:
            problem, accepted = str(error), error.accepted
        print("no clear answer (%s); looking for the run" % problem, flush=True)
        deadline = time.monotonic() + (CONFIRM_SECONDS if accepted else LOOKUP_SECONDS)
        while True:
            runs = own_runs()
            if runs:
                return runs
            if time.monotonic() >= deadline:
                break
            time.sleep(POLL_SECONDS)
        if accepted:
            raise ReleaseError("GitHub accepted the request, but no run named `%s` appeared within %d s. It was not "
                               "sent again and may still start late; re-running the failed jobs is safe"
                               % (title, CONFIRM_SECONDS))
    raise ReleaseError("no run named `%s` appeared after %d attempts. It may still start late; "
                       "re-running the failed jobs is safe" % (title, TRIES))


def run_link(run_id):
    return "%s/%s/actions/runs/%d" % (os.environ.get("GITHUB_SERVER_URL", "https://github.com"), INFRA, run_id)


def follow(runs, token):
    """Wait until all of `runs`, {ID: title}, are done; at least one must have
    succeeded. Every answer, the final one included, must identify its run."""
    ids = set(runs)
    deadline = time.monotonic() + DEPLOY_SECONDS
    done, seen, last_answer = {}, {}, time.monotonic()
    heads, unready = {}, {}  # confirmed infra commits; when details went missing
    while True:
        for run_id in sorted(ids - set(done)):
            try:
                status, run = get("/repos/%s/actions/runs/%d" % (INFRA, run_id), token)
            except ReleaseError as error:
                if time.monotonic() - last_answer >= OUTAGE_SECONDS:
                    raise ReleaseError("lost track of infrastructure run %d, outcome unknown: %s" % (run_id, error))
                continue  # the deploy goes on without us; keep asking
            last_answer = time.monotonic()
            if status == 404 and run_id not in seen:
                wrong, pending = [], ["run"]  # just created, not readable yet
            elif status != 200:
                raise ReleaseError("lost track of infrastructure run %d: %s. Its outcome is unknown"
                                   % (run_id, explain(status, run)))
            else:
                wrong, pending = run_problems(run, run_id, runs[run_id], heads.get(run_id))
            if wrong:  # name the fields only; their values are not ours to print
                raise ReleaseError("infrastructure run %d does not match `%s`: unexpected %s. See %s"
                                   % (run_id, runs[run_id], ", ".join(wrong), run_link(run_id)))
            if pending:
                if run_id not in unready:
                    unready[run_id] = last_answer
                    print("run %d: waiting for its %s" % (run_id, ", ".join(pending)), flush=True)
                if last_answer - unready[run_id] >= CONFIRM_SECONDS:
                    raise ReleaseError("could not confirm infrastructure run %d as `%s` within %d s: no usable %s. "
                                       "It was not requested again and may still deploy; see %s"
                                       % (run_id, runs[run_id], CONFIRM_SECONDS, ", ".join(pending), run_link(run_id)))
                continue
            unready.pop(run_id, None)
            heads[run_id] = run["head_sha"]
            if run_id not in seen:
                report("Infrastructure run: [%s](%s)" % (runs[run_id], run_link(run_id)))
            if seen.get(run_id) != run["status"]:
                print("run %d: %s" % (run_id, run["status"]), flush=True)
            seen[run_id] = run["status"]
            if run["status"] == "completed":
                done[run_id] = run
        if len(done) == len(ids):
            break
        if time.monotonic() >= deadline:
            raise ReleaseError("infrastructure run %s has not finished after %d s; it may still deploy. "
                               "Re-running the failed jobs picks it up again"
                               % (", ".join(str(i) for i in sorted(ids - set(done))), DEPLOY_SECONDS))
        time.sleep(POLL_SECONDS)
    for run_id, run in sorted(done.items()):
        report("Infrastructure run %d attempt %s: **%s**" % (run_id, run.get("run_attempt", "?"), run["conclusion"]))
    if not any(run["conclusion"] == "success" for run in done.values()):
        raise ReleaseError("the deploy did not succeed; see " + ", ".join(run_link(run_id) for run_id in sorted(done)))


class PageTitle(HTMLParser):
    """Collect title text from the HTML head."""

    def __init__(self):
        super().__init__()
        self.titles = []
        self.in_head = False
        self.in_title = False

    def handle_starttag(self, tag, attrs):
        if tag == "head":
            self.in_head = True
        if tag == "title" and self.in_head:
            self.titles.append("")
            self.in_title = True

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False
        if tag in ("head", "title"):
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.titles[-1] += data


def check_site(url):
    """Check public app identity. Infra is the source of the VPS build SHA."""
    deadline = time.monotonic() + SITE_SECONDS
    while True:
        try:
            call = urllib.request.Request(url, headers={"Cache-Control": "no-cache", "User-Agent": APP + "-release"})
            with urllib.request.urlopen(call, timeout=15) as answer:
                page = PageTitle()
                if (answer.status == 200 and answer.geturl() == url
                        and answer.headers.get_content_type() == "text/html"):
                    page.feed(answer.read(1024 * 1024).decode("utf-8"))
                    page.close()
                if page.titles == [PUBLIC_TITLE] and not page.in_title:
                    report("Public health passed at %s with title `%s`." % (url, PUBLIC_TITLE))
                    return
                problem = "did not return HTTP 200 HTML with the exact app title at the configured URL"
        except urllib.error.HTTPError as error:
            with error:
                problem = "HTTP %d" % error.code
        except (OSError, http.client.HTTPException, UnicodeError) as error:
            problem = str(error)
        if time.monotonic() >= deadline:
            raise ReleaseError("%s: %s, although the infrastructure run succeeded. "
                               "It may have been rolled back since" % (url, problem))
        time.sleep(min(POLL_SECONDS, SITE_SECONDS))


def cmd_deploy(tag):
    commit, token = tested_sha(), os.environ["INFRA_TOKEN"]
    tags = release_tags()
    if (tag, commit) not in tags:
        raise ReleaseError("%s does not name the tested commit %s" % (tag, commit))
    if tag == BASELINE:
        report("%s records the existing deployment." % BASELINE)
        return
    if tags[0][0] != tag:
        report("**Not deploying %s:** %s is newer and has its own run." % (tag, tags[0][0]))
        return
    name = "Deploy %s %s %s" % (APP, tag, commit)
    runs = deploy_runs(name, token)
    # A run without a conclusion yet counts as active, whatever its status says.
    active = {run["id"]: run["display_title"] for run in runs
              if run.get("status") != "completed" or not run.get("conclusion")}
    succeeded = [run for run in runs if run.get("conclusion") == "success"]
    if active:
        report("%s is already being deployed." % tag)
        wanted = active
    elif succeeded:
        report("%s was already deployed." % tag)
        wanted = {succeeded[0]["id"]: succeeded[0]["display_title"]}
    else:
        wanted = request_deploy(tag, commit, name, token)
    follow(wanted, token)
    for url in SITES:
        check_site(url)
    report("**Infrastructure deployment succeeded for %s** (`%s`). Public app health passed." % (tag, commit))


def main(argv):
    try:
        if argv[:1] == ["plan"]:
            args = argv[1:]
            allow_missing = args[:1] == ["--allow-missing-baseline"]
            if allow_missing:
                args = args[1:]
            if len(args) > 1 or (args and args[0].startswith("-")):
                sys.stderr.write(__doc__)
                return 2
            commit = args[0] if args else "HEAD"
            try:
                report(describe(plan(commit, must_be_on_main=False), git_text("rev-parse", commit)))
            except BaselineMissing as error:
                if not allow_missing:
                    raise
                report("**Release preview unavailable.** %s" % error)
        elif argv == ["release"]:
            cmd_release()
        elif len(argv) == 2 and argv[0] == "deploy" and TAG_RE.fullmatch(argv[1]):
            cmd_deploy(argv[1])
        else:
            sys.stderr.write(__doc__)
            return 2
    except ReleaseError as error:
        print("::error::%s" % str(error).replace("%", "%25").replace("\r", " ").replace("\n", "%0A"), flush=True)
        path = os.environ.get("GITHUB_STEP_SUMMARY")
        if path:
            with open(path, "a") as f:
                f.write("**Failed:** %s\n\n" % error)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
