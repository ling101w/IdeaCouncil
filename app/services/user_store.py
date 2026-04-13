import json
import hashlib
import secrets
from datetime import datetime
from pathlib import Path

USER_DIR = Path(__file__).parent.parent.parent / "user"


def _user_path(username: str) -> Path:
    return USER_DIR / username


def _profile_path(username: str) -> Path:
    return _user_path(username) / "profile.json"


def _reports_dir(username: str) -> Path:
    return _user_path(username) / "reports"


def _hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000
    ).hex()


def create_user(username: str, password: str) -> bool:
    """Create user directory and profile. Returns False if username taken."""
    if _user_path(username).exists():
        return False
    _user_path(username).mkdir(parents=True)
    _reports_dir(username).mkdir()
    salt = secrets.token_hex(16)
    pwd_hash = _hash_password(password, salt)
    profile = {"username": username, "password_hash": pwd_hash, "salt": salt}
    _profile_path(username).write_text(
        json.dumps(profile, ensure_ascii=False), encoding="utf-8"
    )
    return True


def verify_password(username: str, password: str) -> bool:
    profile_path = _profile_path(username)
    if not profile_path.exists():
        return False
    profile = json.loads(profile_path.read_text(encoding="utf-8"))
    expected = _hash_password(password, profile["salt"])
    return secrets.compare_digest(expected, profile["password_hash"])


def save_report(username: str, report: dict) -> str:
    """Save report JSON under user/reports/. Returns the report_id (filename stem)."""
    reports_dir = _reports_dir(username)
    reports_dir.mkdir(parents=True, exist_ok=True)
    report_id = datetime.now().strftime("%Y%m%d_%H%M%S")
    path = reports_dir / f"{report_id}.json"
    if path.exists():
        report_id = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
        path = reports_dir / f"{report_id}.json"
    path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report_id


def list_reports(username: str) -> list[dict]:
    """Return summary list of reports, newest first."""
    reports_dir = _reports_dir(username)
    if not reports_dir.exists():
        return []
    results = []
    for f in sorted(reports_dir.glob("*.json"), reverse=True):
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            ci = data.get("clarified_idea") or {}
            summary = (
                ci.get("problem_statement")
                or data.get("raw_idea")
                or f.stem
            )
            results.append(
                {
                    "report_id": f.stem,
                    "raw_idea": data.get("raw_idea", ""),
                    "idea_summary": summary,
                }
            )
        except Exception:
            pass
    return results


def get_report(username: str, report_id: str) -> dict | None:
    if ".." in report_id or "/" in report_id or "\\" in report_id:
        return None
    path = _reports_dir(username) / f"{report_id}.json"
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))
