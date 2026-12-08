"""What a git call against GitHub may name, and how the credential reaches it.

Pure functions, so the rules that keep a person's token on its way to GitHub can
be read and tested without a sandbox.
"""

import base64
import re
from collections.abc import Iterable

GITHUB = "https://github.com/"

_NAME = r"[A-Za-z0-9](?:[A-Za-z0-9._-]{0,99})"
REPOSITORY = re.compile(rf"^(?P<owner>{_NAME})/(?P<repo>{_NAME}?)$")
"""`owner/repo`, as GitHub spells them: no slashes, no path, no scheme."""

_REMOTE = re.compile(
    rf"^(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)"
    rf"(?P<owner>{_NAME})/(?P<repo>[A-Za-z0-9][A-Za-z0-9._-]{{0,99}}?)(?:\.git)?/?$"
)

_UNSAFE_CONFIG = re.compile(
    r"^(?:url|http|https|include|includeif|credential|filter|protocol)\.|"
    r"^core\.(?:askpass|sshcommand|hookspath|fsmonitor|gitproxy)$",
    re.IGNORECASE,
)
"""Repository settings that could send the credential somewhere other than GitHub.

`url.*.insteadOf` rewrites the address, `http.*` sets a proxy or switches TLS
verification off, `include*` pulls in a file nobody checked, and the `core` ones
run a program of the repository's choosing while the credential is in the
environment. Any of them in `.git/config` refuses the call rather than being
overridden, because an override has to win for every URL-scoped variant of the
key, and a refusal does not.

A remote's name is letters, digits, `.`, `_` and `-` only. git reads
`remote.<name>.*` for whatever string a push or a fetch names, so a remote named
`https://github.com/owner/name.git` would let its `url` or `pushurl` send the
call, and the credential, to another repository.
"""

_REMOTE_NAME = re.compile(r"[A-Za-z0-9._-]+")
"""The only remote names a repository may configure while the credential is used in it."""

GIT = "/usr/bin/git"
"""git as the shipped runtimes install it from Debian's package, never looked up on `PATH`."""

GIT_EXEC_PATH = "/usr/lib/git-core"
"""Where that package keeps the helpers git starts, `git-remote-https` among them."""

SYSTEM_PATH = "/usr/sbin:/usr/bin:/sbin:/bin"
"""The only directories a git call looks in for a program: none the sandbox user owns."""

_UNSET = (
    "GIT_CONFIG_PARAMETERS",
    "GIT_CONFIG",
    "GIT_CONFIG_SYSTEM",
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_COMMON_DIR",
    "GIT_INDEX_FILE",
    "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
    "GIT_NAMESPACE",
    "GIT_TEMPLATE_DIR",
    "GIT_SSH",
    "GIT_SSH_COMMAND",
    "GIT_PROXY_COMMAND",
    "GIT_ALLOW_PROTOCOL",
    "GIT_SSL_NO_VERIFY",
    "GIT_SSL_CAINFO",
    "GIT_SSL_CAPATH",
    "GIT_CURL_VERBOSE",
    "GIT_TRACE",
    "GIT_TRACE_CURL",
    "GIT_TRACE_PACKET",
    "GIT_TRACE_SETUP",
    "GIT_TRACE2",
    "GIT_TRACE2_EVENT",
    "GIT_TRACE2_PERF",
    "GIT_TRACE_REDACT",
    "CURL_CA_BUNDLE",
    "SSL_CERT_FILE",
    "SSL_CERT_DIR",
    "LD_PRELOAD",
    "LD_LIBRARY_PATH",
    "LD_AUDIT",
    "BASH_ENV",
    "ENV",
)
"""Variables the sandbox's own environment may carry that git or the loader honour.

Each picks the repository, a program to run, where a trace of the traffic is
written, or which certificates are trusted. An empty value is not the same as
none for several of them (`GIT_DIR`, `GIT_SSL_NO_VERIFY`), so they are removed
by `env -u` rather than overridden.
"""


def git_command(*arguments: str) -> list[str]:
    """The argument list of one git call: the system's git, without what the sandbox set.

    Started through `/usr/bin/env`, which removes :data:`_UNSET` and then runs
    :data:`GIT` by its absolute path, so a `git` the agent wrote into a directory on
    its `PATH` is never the one that receives the credential.
    """
    removed = [part for name in _UNSET for part in ("-u", name)]
    return ["/usr/bin/env", *removed, GIT, *arguments]


def repository_url(owner: str, repo: str) -> str:
    """The HTTPS address the credential is scoped to."""
    return f"{GITHUB}{owner}/{repo}.git"


def parse_repository(value: str) -> tuple[str, str] | None:
    """`owner/repo`, or None when it is anything else."""
    match = REPOSITORY.fullmatch(value.strip())
    if match is None or match["repo"] in {"", ".", ".."}:
        return None
    return match["owner"], match["repo"]


def parse_remote(url: str) -> tuple[str, str] | None:
    """A GitHub remote's owner and repository, or None for any other host."""
    match = _REMOTE.fullmatch(url.strip())
    if match is None or match["repo"] in {"", ".", ".."}:
        return None
    return match["owner"], match["repo"]


def _unsafe(name: str) -> bool:
    if _UNSAFE_CONFIG.match(name):
        return True
    if not name.lower().startswith("remote."):
        return False
    remote, _, _key = name[len("remote.") :].rpartition(".")
    return _REMOTE_NAME.fullmatch(remote) is None


def unsafe_settings(names: Iterable[str]) -> list[str]:
    """The repository's settings, from `git config --name-only --list`, that refuse a call."""
    return sorted({name for name in (line.strip() for line in names) if _unsafe(name)})


def valid_branch(name: str) -> bool:
    """A branch name git accepts and that cannot be read as an option or a refspec.

    The rules of `git check-ref-format --branch`, minus the ones a model could only
    meet by trying to: no leading dash, no `:` or whitespace, no `..`, `@{`, `\\`,
    or the characters git reserves for revision syntax.
    """
    if not name or len(name) > 200 or name.startswith(("-", "/")) or name.endswith((".", "/")):
        return False
    if name.endswith(".lock") or ".." in name or "@{" in name or "//" in name or name == "@":
        return False
    if any(char in name for char in " ~^:?*[\\\t\n\r") or any(ord(char) < 32 for char in name):
        return False
    return all(part and not part.startswith(".") for part in name.split("/"))


def valid_directory(path: str) -> bool:
    """A relative path inside the workspace that git cannot take for an option."""
    parts = path.split("/")
    return (
        bool(path)
        and len(path) <= 255
        and not path.startswith(("-", "/"))
        and "\x00" not in path
        and all(part not in {"", ".", ".."} for part in parts)
    )


def basic_header(token: str) -> str:
    """The header value GitHub takes for a token over HTTPS."""
    pair = base64.b64encode(f"x-access-token:{token}".encode()).decode()
    return f"AUTHORIZATION: basic {pair}"


def inspection_environment() -> dict[str, str]:
    """The environment of the git calls that read what a repository configures.

    The person's and the system's configuration are switched off, so the listing
    holds only what the repository itself makes git read: `.git/config`, its
    `config.worktree` and every file an `include` or `includeIf` pulls in. No
    command-line configuration is set, because `git config --list` would list it
    too. Programs come from :data:`SYSTEM_PATH` and git's helpers from
    :data:`GIT_EXEC_PATH`, and `HOME` points nowhere.
    """
    return {
        "PATH": SYSTEM_PATH,
        "GIT_EXEC_PATH": GIT_EXEC_PATH,
        "HOME": "/nonexistent",
        "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_TERMINAL_PROMPT": "0",
    }


def alternates(count_objects: str) -> list[str]:
    """The object stores, from `git count-objects -v`, a repository borrows from.

    git runs in each of them while it negotiates a fetch or a push, reading
    configuration nobody checked, so a repository that has any is refused.
    """
    prefix = "alternate:"
    lines = count_objects.splitlines()
    return [line.removeprefix(prefix).strip() for line in lines if line.startswith(prefix)]


def git_environment(token: str) -> dict[str, str]:
    """The environment of one git call that carries the credential.

    The token travels as an extra header scoped to `https://github.com/`, set
    through `GIT_CONFIG_*` - command-line configuration, never written to a file,
    never on an argument list a recorder or `ps` would show. Git sends it to that
    address alone, so a clone of another host gets nothing. The rest switches off
    what could run a program or ask a question while it is set: the person's and
    the system's configuration, hooks, credential helpers and prompts. git's
    helpers come from :data:`GIT_EXEC_PATH`, any other program from
    :data:`SYSTEM_PATH`, and `HOME` points nowhere, so no file the agent left in
    its home is read.
    """
    settings = [
        (f"http.{GITHUB}.extraheader", basic_header(token)),
        ("credential.helper", ""),
        ("core.askPass", ""),
        ("core.hooksPath", "/dev/null"),
        ("core.fsmonitor", "false"),
        ("http.sslVerify", "true"),
    ]
    environment = {
        "PATH": SYSTEM_PATH,
        "GIT_EXEC_PATH": GIT_EXEC_PATH,
        "HOME": "/nonexistent",
        "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_TERMINAL_PROMPT": "0",
        "GIT_ASKPASS": "/bin/false",
        "SSH_ASKPASS": "/bin/false",
        "GIT_CONFIG_COUNT": str(len(settings)),
    }
    for index, (key, value) in enumerate(settings):
        environment[f"GIT_CONFIG_KEY_{index}"] = key
        environment[f"GIT_CONFIG_VALUE_{index}"] = value
    return environment


def redactions(token: str) -> tuple[str, ...]:
    """Every spelling of the credential that git could print back."""
    return (token, basic_header(token).removeprefix("AUTHORIZATION: basic "))


def redact(text: str, values: tuple[str, ...]) -> str:
    """`text` with every spelling of the credential replaced."""
    for value in values:
        if value:
            text = text.replace(value, "[redacted]")
    return text
