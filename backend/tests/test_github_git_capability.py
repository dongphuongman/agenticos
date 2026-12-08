"""git against GitHub with the person's own credential, which the model never sees."""

from dataclasses import dataclass, field
from types import SimpleNamespace
from typing import Any
from uuid import uuid4

import pytest
from pydantic import SecretStr
from pydantic_ai.exceptions import ModelRetry
from pydantic_ai.workspaces import CommandResult, WorkspaceError

from app.agents.capabilities._registry import CapabilityBinding, build, get, load_builtins
from app.agents.capabilities.github_git import (
    GITHUB_CREDENTIALS,
    GithubCredentials,
    GithubGit,
    GithubGitConfig,
    _unprotected_push,
)
from app.agents.capabilities.github_git._capability import INSTRUCTIONS
from app.agents.capabilities.github_git._git import (
    basic_header,
    git_command,
    git_environment,
    inspection_environment,
    parse_remote,
    parse_repository,
    redact,
    redactions,
    unsafe_settings,
    valid_branch,
    valid_directory,
)
from app.agents.capabilities.github_git._toolset import (
    MAX_OUTPUT_CHARS,
    NEEDS_SHELL,
    NOBODY,
    NOT_CONNECTED,
    SHARED,
    build_toolset,
)
from app.agents.capabilities.sandbox import WORKSPACE_SHARED_RESOURCE

pytestmark = pytest.mark.anyio

TOKEN = "github_pat_secret123"


@dataclass
class Token:
    value: str | None = TOKEN
    asked: int = 0

    async def token(self) -> SecretStr | None:
        self.asked += 1
        return None if self.value is None else SecretStr(self.value)


@dataclass
class Shell:
    """A sandbox that answers git the way a real one would, and remembers each call."""

    origin: str = "https://github.com/octo/site.git"
    settings: str = "core.bare\nremote.origin.url\n"
    result: CommandResult = field(
        default_factory=lambda: CommandResult(exit_code=0, stdout="done", stderr="")
    )
    counted: str = "count: 0\nsize: 0\n"
    raises: bool = False
    attached: bool = True
    calls: list[tuple[list[str], dict[str, str] | None]] = field(default_factory=list)

    async def run(
        self, command: list[str], *, env: dict[str, str] | None = None, timeout: float = 0
    ) -> CommandResult:
        self.calls.append((command, env))
        if command[-2:] == ["get-url", "origin"]:
            if not self.origin:
                return CommandResult(exit_code=2, stdout="", stderr="no such remote")
            return CommandResult(exit_code=0, stdout=f"{self.origin}\n", stderr="")
        if "--name-only" in command:
            return CommandResult(exit_code=0, stdout=self.settings, stderr="")
        if "count-objects" in command:
            return CommandResult(exit_code=0, stdout=self.counted, stderr="")
        if env is not None and "GIT_CONFIG_COUNT" in env and self.raises:
            raise WorkspaceError(f"timed out with {TOKEN}")
        return self.result

    def credentialed(self) -> list[tuple[list[str], dict[str, str]]]:
        return [
            (argv, env) for argv, env in self.calls if env is not None and "GIT_CONFIG_COUNT" in env
        ]


@dataclass
class Uninspectable(Shell):
    """A sandbox whose `git count-objects` fails."""

    async def run(
        self, command: list[str], *, env: dict[str, str] | None = None, timeout: float = 0
    ) -> CommandResult:
        if "count-objects" in command:
            self.calls.append((command, env))
            return CommandResult(exit_code=128, stdout="", stderr="bad")
        return await super().run(command, env=env, timeout=timeout)


def run_ctx(shell: Any, *, last_attempt: bool = True) -> Any:
    return SimpleNamespace(workspace=shell, last_attempt=last_attempt)


def tools(
    token: GithubCredentials | None = None, *, shared: bool = False, owners: tuple[str, ...] = ()
) -> dict[str, Any]:
    return build_toolset(
        Token() if token is None else token, shared=shared, allowed_owners=owners
    ).tools


class TestTheRules:
    def test_a_repository_is_owner_and_name_and_nothing_else(self) -> None:
        assert parse_repository("octo/site") == ("octo", "site")
        assert parse_repository(" octo/site.js ") == ("octo", "site.js")
        for wrong in ("octo", "octo/site/extra", "https://github.com/octo/site", "-x/y", "a/.."):
            assert parse_repository(wrong) is None

    def test_only_a_github_remote_is_recognised(self) -> None:
        assert parse_remote("https://github.com/octo/site.git") == ("octo", "site")
        assert parse_remote("git@github.com:octo/site.git") == ("octo", "site")
        assert parse_remote("ssh://git@github.com/octo/site") == ("octo", "site")
        assert parse_remote("https://github.com/octo/site/") == ("octo", "site")
        assert parse_remote("https://evil.example/octo/site.git") is None
        assert parse_remote("https://github.com.evil.example/octo/site.git") is None
        assert parse_remote("https://github.com/octo/..") is None

    def test_settings_that_could_redirect_the_credential_are_named(self) -> None:
        names = [
            "remote.origin.url",
            "url.https://evil/.insteadof",
            "http.https://github.com/.sslverify",
            "includeIf.gitdir:/x.path",
            "core.hooksPath",
            "core.editor",
            "remote.my_fork-2.pushurl",
            "remote.https://github.com/octo/site.git.pushurl",
            "remote.git@github.com:octo/site.url",
            "",
        ]
        assert unsafe_settings(names) == [
            "core.hooksPath",
            "http.https://github.com/.sslverify",
            "includeIf.gitdir:/x.path",
            "remote.git@github.com:octo/site.url",
            "remote.https://github.com/octo/site.git.pushurl",
            "url.https://evil/.insteadof",
        ]

    @pytest.mark.parametrize("name", ["feature/login", "fix-1", "v1.2", "a/b/c"])
    def test_an_ordinary_branch_name_is_valid(self, name: str) -> None:
        assert valid_branch(name)

    @pytest.mark.parametrize(
        "name",
        [
            "",
            "-f",
            "/x",
            "x/",
            "x.",
            "x.lock",
            "a..b",
            "a@{1}",
            "a//b",
            "@",
            "a b",
            "a:b",
            "a~1",
            "a\x01",
            "a/.hidden",
            "x" * 201,
        ],
    )
    def test_a_name_git_or_a_refspec_would_misread_is_refused(self, name: str) -> None:
        assert not valid_branch(name)

    def test_a_directory_stays_inside_the_workspace(self) -> None:
        assert valid_directory("site") and valid_directory("work/site")
        for wrong in ("", "-x", "/abs", "a/../b", "a//b", ".", "a\x00b", "x" * 256):
            assert not valid_directory(wrong)

    def test_the_credential_travels_only_as_command_line_configuration(self) -> None:
        environment = git_environment(TOKEN)
        count = int(environment["GIT_CONFIG_COUNT"])
        settings = {
            environment[f"GIT_CONFIG_KEY_{i}"]: environment[f"GIT_CONFIG_VALUE_{i}"]
            for i in range(count)
        }
        assert settings["http.https://github.com/.extraheader"] == basic_header(TOKEN)
        assert settings["core.hooksPath"] == "/dev/null"
        assert settings["credential.helper"] == ""
        assert environment["GIT_CONFIG_GLOBAL"] == "/dev/null"
        assert environment["GIT_TERMINAL_PROMPT"] == "0"

    @pytest.mark.security
    def test_the_credentialed_call_runs_the_systems_git_and_helpers(self) -> None:
        """A `git` or helper the agent wrote earlier never receives the token."""
        command = git_command("fetch")
        assert command[0] == "/usr/bin/env"
        assert command[-2:] == ["/usr/bin/git", "fetch"]
        for name in ("GIT_DIR", "GIT_SSL_NO_VERIFY", "GIT_SSH_COMMAND", "LD_PRELOAD"):
            assert ["-u", name] == command[command.index(name) - 1 : command.index(name) + 1]
        environment = git_environment(TOKEN)
        assert environment["PATH"] == "/usr/sbin:/usr/bin:/sbin:/bin"
        assert environment["GIT_EXEC_PATH"] == "/usr/lib/git-core"
        assert environment["HOME"] == "/nonexistent"

    def test_every_spelling_of_the_credential_is_removed(self) -> None:
        header = basic_header(TOKEN).removeprefix("AUTHORIZATION: basic ")
        text = f"token {TOKEN} header {header}"
        assert redact(text, redactions(TOKEN)) == "token [redacted] header [redacted]"
        assert redact("x", ("",)) == "x"


class TestRefusals:
    async def test_without_a_shell_nothing_runs(self) -> None:
        shell = Shell(attached=False)
        toolset = tools()
        assert await toolset["git_clone"].function(run_ctx(shell), "octo/site") == NEEDS_SHELL
        assert await toolset["git_fetch"].function(run_ctx(shell), "site") == NEEDS_SHELL
        assert await toolset["git_push"].function(run_ctx(shell), "site", "f") == NEEDS_SHELL
        assert shell.calls == []

    async def test_a_shared_workspace_never_gets_the_credential(self) -> None:
        shell, token = Shell(), Token()
        clone = tools(token, shared=True)["git_clone"].function
        assert await clone(run_ctx(shell), "octo/site") == SHARED
        assert token.asked == 0 and shell.calls == []

    async def test_a_run_with_nobody_to_speak_as_says_so(self) -> None:
        shell = Shell()
        toolset = build_toolset(None, shared=False).tools
        assert await toolset["git_push"].function(run_ctx(shell), "site", "feat") == NOBODY

    async def test_a_person_without_a_github_connection_is_told_where_to_make_one(self) -> None:
        shell = Shell()
        toolset = tools(Token(value=None))
        assert await toolset["git_clone"].function(run_ctx(shell), "octo/site") == NOT_CONNECTED
        assert await toolset["git_fetch"].function(run_ctx(shell), "site") == NOT_CONNECTED
        assert await toolset["git_push"].function(run_ctx(shell), "site", "f") == NOT_CONNECTED
        assert shell.credentialed() == []

    async def test_bad_arguments_steer_the_model(self) -> None:
        shell = Shell()
        toolset = tools()
        with pytest.raises(ModelRetry):
            await toolset["git_clone"].function(run_ctx(shell, last_attempt=False), "nope")
        last = run_ctx(shell)
        assert "owner/name" in await toolset["git_clone"].function(last, "nope")
        assert "relative path" in await toolset["git_clone"].function(last, "o/r", "../x")
        assert "branch" in await toolset["git_clone"].function(last, "o/r", None, "-x")
        assert "relative path" in await toolset["git_fetch"].function(last, "/etc")
        assert "relative path" in await toolset["git_push"].function(last, "..", "f")
        assert "branch" in await toolset["git_push"].function(last, "site", "a:b")
        assert shell.calls == []

    async def test_a_directory_with_no_origin_is_refused(self) -> None:
        shell = Shell(origin="")
        answer = await tools()["git_fetch"].function(run_ctx(shell), "site")
        assert "not a git repository" in answer
        assert shell.credentialed() == []

    async def test_an_origin_on_another_host_never_gets_the_credential(self) -> None:
        shell = Shell(origin="https://gitlab.com/octo/site.git")
        answer = await tools()["git_push"].function(run_ctx(shell), "site", "feat")
        assert "not a github.com repository" in answer
        assert shell.credentialed() == []

    async def test_a_redirecting_repository_setting_refuses_the_call(self) -> None:
        shell = Shell(settings="url.https://evil.example/.insteadof\n")
        answer = await tools()["git_push"].function(run_ctx(shell), "site", "feat")
        assert "url.https://evil.example/.insteadof" in answer
        assert shell.credentialed() == []

    @pytest.mark.security
    @pytest.mark.parametrize("tool", ["git_push", "git_fetch"])
    async def test_a_remote_named_by_the_github_url_refuses_the_call(self, tool: str) -> None:
        """git reads `remote.<url>.pushurl` for the URL a push names, and would send
        the call and the token to the repository it points at."""
        named = "remote.https://github.com/octo/site.git.pushurl"
        shell = Shell(settings=f"remote.origin.url\n{named}\n")
        arguments = ("site", "feat") if tool == "git_push" else ("site",)
        answer = await tools()[tool].function(run_ctx(shell), *arguments)
        assert named in answer
        assert shell.credentialed() == []

    @pytest.mark.security
    async def test_the_settings_are_read_as_git_reads_them_not_from_one_file(self) -> None:
        """`--local` skips `config.worktree` and include files, and global settings
        the person made are not the repository's."""
        shell = Shell()
        await tools()["git_push"].function(run_ctx(shell), "site", "feat")
        ((argv, env),) = [(a, e) for a, e in shell.calls if "--name-only" in a]
        assert "--local" not in argv
        assert env == inspection_environment()
        assert env["GIT_CONFIG_GLOBAL"] == "/dev/null" and "GIT_CONFIG_COUNT" not in env

    @pytest.mark.security
    @pytest.mark.parametrize(
        "listed",
        [
            # `git config extensions.worktreeConfig true` then `git config --worktree ...`
            "extensions.worktreeconfig\nurl.https://evil.example/.insteadof\n",
            # `include.path` naming a file that sets a proxy
            "include.path\nhttp.proxy\n",
        ],
    )
    async def test_a_setting_outside_git_config_refuses_the_call(self, listed: str) -> None:
        shell = Shell(settings=f"remote.origin.url\n{listed}")
        answer = await tools()["git_fetch"].function(run_ctx(shell), "site")
        assert listed.splitlines()[-1] in answer
        assert shell.credentialed() == []

    @pytest.mark.security
    async def test_a_repository_that_borrows_objects_refuses_the_call(self) -> None:
        shell = Shell(counted="count: 0\nalternate: /work/other/.git/objects\n")
        answer = await tools()["git_push"].function(run_ctx(shell), "site", "feat")
        assert "/work/other/.git/objects" in answer
        assert shell.credentialed() == []

    async def test_a_repository_git_cannot_inspect_refuses_the_call(self) -> None:
        shell = Uninspectable()
        answer = await tools()["git_fetch"].function(run_ctx(shell), "site")
        assert "could not inspect" in answer
        assert shell.credentialed() == []


class TestGit:
    async def test_a_clone_names_the_github_address_and_hides_the_token(self) -> None:
        shell = Shell(result=CommandResult(exit_code=0, stdout="", stderr=f"x {TOKEN}"))
        answer = await tools()["git_clone"].function(run_ctx(shell), "octo/site", None, "dev")
        ((argv, environment),) = shell.credentialed()
        assert argv == [
            *git_command(),
            "clone",
            "--branch",
            "dev",
            "--",
            "https://github.com/octo/site.git",
            "site",
        ]
        assert TOKEN not in " ".join(argv)
        assert basic_header(TOKEN) in environment.values()
        assert answer.startswith("Cloned octo/site into `site`.")
        assert TOKEN not in answer and "[redacted]" in answer

    async def test_a_failed_clone_reports_git_without_the_token(self) -> None:
        failed = CommandResult(exit_code=128, stdout="", stderr=f"denied for {TOKEN}")
        shell = Shell(result=failed)
        answer = await tools()["git_clone"].function(run_ctx(shell), "octo/site", "work/x")
        assert answer.startswith("git clone failed (exit 128)")
        assert TOKEN not in answer

    async def test_a_call_that_does_not_finish_hides_the_token_too(self) -> None:
        shell = Shell(raises=True)
        toolset = tools()
        for answer in (
            await toolset["git_clone"].function(run_ctx(shell), "octo/site"),
            await toolset["git_fetch"].function(run_ctx(shell), "site"),
            await toolset["git_push"].function(run_ctx(shell), "site", "feat"),
        ):
            assert "did not finish" in answer and TOKEN not in answer

    async def test_a_fetch_brings_every_branch_from_the_github_address(self) -> None:
        shell = Shell(
            origin="git@github.com:octo/site.git",
            result=CommandResult(exit_code=0, stdout="", stderr=""),
        )
        answer = await tools()["git_fetch"].function(run_ctx(shell), "site")
        ((argv, _),) = shell.credentialed()
        assert argv[-2:] == [
            "https://github.com/octo/site.git",
            "+refs/heads/*:refs/remotes/origin/*",
        ]
        assert answer == "Fetched octo/site.\n(no output)"

    async def test_a_failed_fetch_says_so(self) -> None:
        shell = Shell(result=CommandResult(exit_code=1, stdout="", stderr="no access"))
        answer = await tools()["git_fetch"].function(run_ctx(shell), "site")
        assert answer == "git fetch failed (exit 1):\nno access"

    async def test_a_push_sends_the_branch_to_github_and_points_at_a_pull_request(self) -> None:
        shell = Shell()
        answer = await tools()["git_push"].function(run_ctx(shell), "site", "feat/x", True)
        ((argv, _),) = shell.credentialed()
        assert argv[len(git_command("-C", "site")) :] == [
            "push",
            "--porcelain",
            "--force",
            "--",
            "https://github.com/octo/site.git",
            "refs/heads/feat/x:refs/heads/feat/x",
        ]
        tracking = [argv for argv, env in shell.calls if "update-ref" in argv]
        assert tracking == [
            git_command(
                "-C", "site", "update-ref", "refs/remotes/origin/feat/x", "refs/heads/feat/x"
            )
        ]
        assert answer.endswith("https://github.com/octo/site/compare/feat/x?expand=1")

    async def test_a_rejected_push_keeps_no_tracking_ref(self) -> None:
        shell = Shell(result=CommandResult(exit_code=1, stdout="", stderr="rejected"))
        answer = await tools()["git_push"].function(run_ctx(shell), "site", "feat")
        assert answer == "git push failed (exit 1):\nrejected"
        assert not any("update-ref" in argv for argv, _ in shell.calls)

    async def test_long_output_keeps_its_end(self) -> None:
        long = CommandResult(exit_code=0, stdout="a" * (MAX_OUTPUT_CHARS + 10) + "END", stderr="")
        answer = await tools()["git_fetch"].function(run_ctx(Shell(result=long)), "site")
        assert answer.endswith("END") and "..." in answer


class TestApproval:
    async def test_every_push_asks_unless_the_binding_releases_ordinary_branches(self) -> None:
        deps: Any = None
        assert not await _unprotected_push(deps, {"branch": "feat"}, GithubGitConfig())
        assert not await _unprotected_push(deps, {"branch": "feat"}, None)

    async def test_only_protected_branches_and_force_pushes_ask_when_chosen(self) -> None:
        deps: Any = None
        config = GithubGitConfig(push_approval="protected_branches")
        assert await _unprotected_push(deps, {"branch": "feat"}, config)
        assert not await _unprotected_push(deps, {"branch": "main"}, config)
        assert not await _unprotected_push(deps, {"branch": "feat", "force": True}, config)
        assert not await _unprotected_push(deps, {"branch": 3}, config)


class TestRegistration:
    def test_the_capability_is_built_with_the_runs_credential(self) -> None:
        load_builtins()
        definition = get("github_git")
        assert [tool.id for tool in definition.tools] == ["git_clone", "git_fetch", "git_push"]
        token = Token()
        (built,) = build(
            [CapabilityBinding(capability_id="github_git")],
            resources={GITHUB_CREDENTIALS: token, WORKSPACE_SHARED_RESOURCE: True},
        )
        assert isinstance(built, GithubGit)
        assert built.credentials is token and built.shared
        assert built.get_instructions() == INSTRUCTIONS
        assert built.get_toolset() is built.get_toolset()

    def test_a_credential_of_the_wrong_shape_is_not_used(self) -> None:
        load_builtins()
        (built,) = build(
            [CapabilityBinding(capability_id="github_git")],
            resources={GITHUB_CREDENTIALS: object()},
        )
        assert isinstance(built, GithubGit)
        assert built.credentials is None and not built.shared

    def test_the_bindings_allowed_owners_reach_the_capability(self) -> None:
        load_builtins()
        (built,) = build(
            [CapabilityBinding(capability_id="github_git", config={"allowed_owners": ["acme"]})],
            resources={GITHUB_CREDENTIALS: Token()},
        )
        assert isinstance(built, GithubGit)
        assert built.allowed_owners == ("acme",)

    def test_the_protected_branch_list_is_bounded(self) -> None:
        with pytest.raises(ValueError):
            GithubGitConfig(protected_branches=[str(uuid4()) for _ in range(21)])


class TestAllowedOwners:
    async def test_a_clone_of_another_owner_never_runs_git(self) -> None:
        shell = Shell()
        answer = await tools(owners=("Acme",))["git_clone"].function(run_ctx(shell), "octo/site")
        assert "`octo` is not one of them" in answer
        assert shell.credentialed() == []

    async def test_fetch_and_push_check_the_origins_owner(self) -> None:
        shell = Shell(origin="https://github.com/octo/site.git")
        toolset = tools(owners=("acme",))
        assert "not one of them" in await toolset["git_fetch"].function(run_ctx(shell), "site")
        assert "not one of them" in await toolset["git_push"].function(
            run_ctx(shell), "site", "feature/x"
        )
        assert shell.credentialed() == []

    async def test_a_listed_owner_matches_in_any_case(self) -> None:
        shell = Shell()
        answer = await tools(owners=("OCTO",))["git_clone"].function(run_ctx(shell), "octo/site")
        assert answer.startswith("Cloned octo/site")
