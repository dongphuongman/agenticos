"""The OAuth session cookie is https-only outside local development."""

import pytest
from starlette.middleware.sessions import SessionMiddleware

from app.core.config import settings


def _session_options() -> dict[str, object]:
    from app.main import create_app

    app = create_app()
    (middleware,) = [m for m in app.user_middleware if m.cls is SessionMiddleware]
    return dict(middleware.kwargs)


@pytest.mark.parametrize(
    ("environment", "https_only"),
    [("local", False), ("development", False), ("staging", True), ("production", True)],
)
def test_session_cookie_is_secure_outside_development(
    monkeypatch: pytest.MonkeyPatch, environment: str, https_only: bool
) -> None:
    monkeypatch.setattr(settings, "ENVIRONMENT", environment)

    options = _session_options()

    assert options["https_only"] is https_only
    assert options["same_site"] == "lax"
