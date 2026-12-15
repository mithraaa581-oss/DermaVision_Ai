"""Per-account SQLite persistence for the DermaVisionAI dashboards.

Accounts live in one small registry database (``data/accounts.db``) that holds
usernames, password hashes, display names, and security-question recovery
data. Every account's dashboard state is then stored in its own SQLite file
under ``data/users/``. Keeping one database per username means a bug in one
account's queries can never expose another account's scans, routine, or
progress: the query never opens the other account's file at all.

The file name is a SHA-256 digest of the canonical username, so a username
that contains characters unsuitable for a path can never escape the users
directory.
"""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import date, datetime, timezone

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DEFAULT_ACCOUNTS_DB_PATH = os.path.join(DATA_DIR, "accounts.db")
DEFAULT_USERS_DIR = os.path.join(DATA_DIR, "users")

DEFAULT_PROFILE = {
    "name": "DermaVisionAI User",
    "skin_type": "Normal to Dry",
    "concerns": ["Acne", "Dryness"],
    "preferences": ["Fragrance-Free", "Barrier-Safe"],
    "budget": "Moderate",
    "avatar": "",
}

REGISTRY_SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts (
    username TEXT PRIMARY KEY COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    recovery_question TEXT NOT NULL DEFAULT '',
    recovery_answer_hash TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_login_at TEXT NOT NULL DEFAULT ''
);
"""

# Every user file stores only that user's data, so rows no longer need an
# owner column and the profile is a single row.
USER_SCHEMA = """
CREATE TABLE IF NOT EXISTS profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL,
    skin_type TEXT NOT NULL,
    concerns TEXT NOT NULL,
    preferences TEXT NOT NULL,
    budget TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL,
    score INTEGER NOT NULL,
    skin_type TEXT NOT NULL,
    skin_texture TEXT NOT NULL,
    levels TEXT NOT NULL,
    findings TEXT NOT NULL,
    metrics TEXT NOT NULL,
    note TEXT NOT NULL,
    thumbnail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_scans_created ON scans(created_at);

CREATE TABLE IF NOT EXISTS routine_items (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    brand TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL DEFAULT 0,
    tier TEXT NOT NULL DEFAULT '',
    ingredients TEXT NOT NULL DEFAULT '[]',
    source TEXT NOT NULL DEFAULT 'selection',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS custom_steps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS routine_completions (
    day TEXT NOT NULL,
    mode TEXT NOT NULL,
    item_key TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (day, mode, item_key)
);
CREATE INDEX IF NOT EXISTS idx_completions_day ON routine_completions(day);
"""

_ready_dbs = set()
_ready_lock = threading.Lock()


def db_path():
    """Path to the account registry database.

    ``DERMAVISION_DB`` remains supported so tests and deployments can point
    the whole data directory at a temporary or mounted location.
    """
    return (
        os.environ.get("DERMAVISION_DB")
        or os.environ.get("DERMAGLOW_DB")
        or DEFAULT_ACCOUNTS_DB_PATH
    )


def users_dir():
    override = os.environ.get("DERMAVISION_USERS_DIR")
    if override:
        return override
    if os.environ.get("DERMAVISION_DB") or os.environ.get("DERMAGLOW_DB"):
        # Keep the per-user files next to a relocated registry database.
        return os.path.join(os.path.dirname(db_path()), "users")
    return DEFAULT_USERS_DIR


def user_db_path(username):
    digest = hashlib.sha256(username.strip().lower().encode("utf-8")).hexdigest()
    return os.path.join(users_dir(), digest + ".db")


def utc_now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def local_day():
    return date.today().isoformat()


def _loads(value, fallback):
    try:
        parsed = json.loads(value)
    except (TypeError, ValueError):
        return fallback
    return parsed


@contextmanager
def _sqlite_connection(path):
    """Yield a configured SQLite connection and always close it again."""
    directory = os.path.dirname(path)
    if directory:
        os.makedirs(directory, exist_ok=True)
    connection = sqlite3.connect(path, timeout=30)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("PRAGMA foreign_keys=ON")
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


@contextmanager
def get_connection():
    """Connection to the account registry database."""
    with _sqlite_connection(db_path()) as connection:
        yield connection


@contextmanager
def user_connection(username):
    """Connection to one account's private database."""
    ensure_user_db(username)
    with _sqlite_connection(user_db_path(username)) as connection:
        yield connection


def init_db():
    """Create the registry and the per-user storage directory."""
    with get_connection() as connection:
        connection.executescript(REGISTRY_SCHEMA)
    os.makedirs(users_dir(), exist_ok=True)


# ---------------------------------------------------------------------------
# Accounts
# ---------------------------------------------------------------------------

def get_account(username):
    if not username:
        return None
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM accounts WHERE username = ?", (username,)
        ).fetchone()
    return _account_row_to_dict(row) if row else None


def _account_row_to_dict(row):
    return {
        "username": row["username"],
        "password_hash": row["password_hash"],
        "display_name": row["display_name"],
        "recovery_question": row["recovery_question"],
        "recovery_answer_hash": row["recovery_answer_hash"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "last_login_at": row["last_login_at"],
    }


def create_account(
    username,
    password_hash,
    display_name=DEFAULT_PROFILE["name"],
    recovery_question="",
    recovery_answer_hash="",
):
    """Create an account and its private database.

    Returns the account dict, or ``None`` when the username is already taken.
    The registry's ``COLLATE NOCASE`` primary key makes the check
    case-insensitive, so "Alex" and "alex" are the same account.
    """
    now = utc_now()
    try:
        with get_connection() as connection:
            connection.execute(
                """
                INSERT INTO accounts
                    (username, password_hash, display_name, recovery_question,
                     recovery_answer_hash, created_at, updated_at, last_login_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, '')
                """,
                (
                    username,
                    password_hash,
                    display_name or DEFAULT_PROFILE["name"],
                    recovery_question,
                    recovery_answer_hash,
                    now,
                    now,
                ),
            )
    except sqlite3.IntegrityError:
        return None

    init_user_db(username, display_name)
    return get_account(username)


def update_password(username, password_hash):
    with get_connection() as connection:
        connection.execute(
            "UPDATE accounts SET password_hash = ?, updated_at = ? WHERE username = ?",
            (password_hash, utc_now(), username),
        )


def update_account_name(username, name):
    with get_connection() as connection:
        connection.execute(
            "UPDATE accounts SET display_name = ?, updated_at = ? WHERE username = ?",
            (name, utc_now(), username),
        )


def mark_login(username):
    now = utc_now()
    with get_connection() as connection:
        connection.execute(
            "UPDATE accounts SET last_login_at = ?, updated_at = ? WHERE username = ?",
            (now, now, username),
        )


# ---------------------------------------------------------------------------
# Per-user database
# ---------------------------------------------------------------------------

def init_user_db(username, display_name=None):
    """Create this account's tables and default profile row."""
    if not username:
        raise ValueError("A username is required.")
    path = user_db_path(username)
    if display_name is None:
        account = get_account(username)
        display_name = (account or {}).get("display_name") or DEFAULT_PROFILE["name"]
    now = utc_now()
    with _sqlite_connection(path) as connection:
        connection.executescript(USER_SCHEMA)
        connection.execute(
            """
            INSERT OR IGNORE INTO profile
                (id, name, skin_type, concerns, preferences, budget, avatar,
                 created_at, updated_at)
            VALUES (1, ?, ?, ?, ?, ?, '', ?, ?)
            """,
            (
                display_name or DEFAULT_PROFILE["name"],
                DEFAULT_PROFILE["skin_type"],
                json.dumps(DEFAULT_PROFILE["concerns"]),
                json.dumps(DEFAULT_PROFILE["preferences"]),
                DEFAULT_PROFILE["budget"],
                now,
                now,
            ),
        )
    with _ready_lock:
        _ready_dbs.add(path)


def ensure_user_db(username):
    if not username:
        raise ValueError("A username is required.")
    path = user_db_path(username)
    with _ready_lock:
        ready = path in _ready_dbs
    if ready and os.path.exists(path):
        return
    init_user_db(username)


def _guest_profile():
    return {
        **DEFAULT_PROFILE,
        "username": "",
        "created_at": "",
        "updated_at": "",
    }


def get_profile(username=None):
    """Return this account's profile, or in-memory defaults for a guest."""
    if not username:
        return _guest_profile()
    ensure_user_db(username)
    with user_connection(username) as connection:
        row = connection.execute(
            "SELECT * FROM profile WHERE id = 1"
        ).fetchone()
    if row is None:
        profile = _guest_profile()
        profile["username"] = username
        return profile
    return _profile_row_to_dict(row, username)


def _profile_row_to_dict(row, username):
    return {
        "username": username,
        "name": row["name"],
        "skin_type": row["skin_type"],
        "concerns": _loads(row["concerns"], []),
        "preferences": _loads(row["preferences"], []),
        "budget": row["budget"],
        "avatar": row["avatar"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def update_profile(username, fields):
    """Update profile fields for one account."""
    if not username:
        raise ValueError("A signed-in account is required.")
    current = get_profile(username)
    merged = {**current, **fields}
    with user_connection(username) as connection:
        connection.execute(
            """
            UPDATE profile
               SET name = ?, skin_type = ?, concerns = ?, preferences = ?,
                   budget = ?, avatar = ?, updated_at = ?
             WHERE id = 1
            """,
            (
                merged["name"],
                merged["skin_type"],
                json.dumps(merged["concerns"]),
                json.dumps(merged["preferences"]),
                merged["budget"],
                merged["avatar"],
                utc_now(),
            ),
        )
    if fields.get("name"):
        update_account_name(username, fields["name"])
    return get_profile(username)


# ---------------------------------------------------------------------------
# Scans
# ---------------------------------------------------------------------------

def scan_row_to_dict(row):
    return {
        "id": row["id"],
        "created_at": row["created_at"],
        "date": row["created_at"][:10],
        "score": row["score"],
        "skin_type": row["skin_type"],
        "skin_texture": row["skin_texture"],
        "levels": _loads(row["levels"], {}),
        "findings": _loads(row["findings"], {}),
        "metrics": _loads(row["metrics"], {}),
        "note": row["note"],
        "thumbnail": row["thumbnail"],
    }


def add_scan(username, scan):
    if not username:
        raise ValueError("A signed-in account is required to save a scan.")
    with user_connection(username) as connection:
        cursor = connection.execute(
            """
            INSERT INTO scans
                (created_at, score, skin_type, skin_texture, levels, findings,
                 metrics, note, thumbnail)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                utc_now(),
                scan["score"],
                scan["skin_type"],
                scan["skin_texture"],
                json.dumps(scan["levels"]),
                json.dumps(scan["findings"]),
                json.dumps(scan["metrics"]),
                scan["note"],
                scan.get("thumbnail", ""),
            ),
        )
        scan_id = cursor.lastrowid
    return get_scan(username, scan_id)


def get_scan(username, scan_id):
    if not username:
        return None
    with user_connection(username) as connection:
        row = connection.execute(
            "SELECT * FROM scans WHERE id = ?", (scan_id,)
        ).fetchone()
    return scan_row_to_dict(row) if row else None


def list_scans(username=None, limit=50):
    if not username:
        # Guests never see another account's scan history.
        return []
    with user_connection(username) as connection:
        rows = connection.execute(
            "SELECT * FROM scans ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [scan_row_to_dict(row) for row in rows]


def latest_scan(username=None):
    scans = list_scans(username, 1)
    return scans[0] if scans else None


# ---------------------------------------------------------------------------
# Routine items
# ---------------------------------------------------------------------------

def _routine_item_row(row):
    return {
        "id": row["id"],
        "product_id": row["product_id"],
        "brand": row["brand"],
        "name": row["name"],
        "category": row["category"],
        "priceINR": row["price"],
        "tier": row["tier"],
        "ingredients": _loads(row["ingredients"], []),
        "source": row["source"],
        "created_at": row["created_at"],
    }


def list_routine_items(username=None):
    if not username:
        return []
    with user_connection(username) as connection:
        rows = connection.execute(
            "SELECT * FROM routine_items ORDER BY created_at ASC, id ASC"
        ).fetchall()
    return [_routine_item_row(row) for row in rows]


def clear_routine_selection(username):
    if not username:
        return
    with user_connection(username) as connection:
        connection.execute(
            "DELETE FROM routine_items WHERE source = 'selection'"
        )


def set_routine_selection(username, products):
    """Replace the selected routine while keeping custom steps intact."""
    if not username:
        raise ValueError("A signed-in account is required to save a routine.")
    now = utc_now()
    with user_connection(username) as connection:
        connection.execute(
            "DELETE FROM routine_items WHERE source = 'selection'"
        )
        for product in products:
            connection.execute(
                """
                INSERT INTO routine_items
                    (id, product_id, brand, name, category, price, tier,
                     ingredients, source, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    uuid.uuid4().hex,
                    str(product.get("id", "")),
                    str(product.get("brand", "")),
                    str(product.get("name", "")),
                    str(product.get("category", "Serum")),
                    float(product.get("priceINR") or 0),
                    str(product.get("tier", "")),
                    json.dumps(product.get("ingredients") or []),
                    "selection",
                    now,
                ),
            )
    return list_routine_items(username)


def add_routine_item(username, item, source="manual"):
    if not username:
        raise ValueError("A signed-in account is required to save a routine.")
    now = utc_now()
    item_id = uuid.uuid4().hex
    with user_connection(username) as connection:
        connection.execute(
            """
            INSERT INTO routine_items
                (id, product_id, brand, name, category, price, tier,
                 ingredients, source, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                item_id,
                str(item.get("product_id") or item.get("id") or item_id),
                str(item.get("brand", "DermaVisionAI Curated")),
                str(item.get("name", "Skincare step")),
                str(item.get("category", "Serum")),
                float(item.get("priceINR") or 0),
                str(item.get("tier", "")),
                json.dumps(item.get("ingredients") or []),
                source,
                now,
            ),
        )
    return get_routine_item(username, item_id)


def get_routine_item(username, item_id):
    if not username:
        return None
    with user_connection(username) as connection:
        row = connection.execute(
            "SELECT * FROM routine_items WHERE id = ?", (item_id,)
        ).fetchone()
    return _routine_item_row(row) if row else None


def remove_routine_item(username, item_id):
    if not username:
        return False
    with user_connection(username) as connection:
        cursor = connection.execute(
            "DELETE FROM routine_items WHERE id = ?", (item_id,)
        )
    return cursor.rowcount > 0


def list_custom_steps(username=None):
    if not username:
        return []
    with user_connection(username) as connection:
        rows = connection.execute(
            "SELECT * FROM custom_steps ORDER BY created_at ASC, id ASC"
        ).fetchall()
    return [
        {
            "id": row["id"],
            "name": row["name"],
            "category": row["category"],
            "created_at": row["created_at"],
        }
        for row in rows
    ]


def add_custom_step(username, name, category):
    if not username:
        raise ValueError("A signed-in account is required for custom routine steps.")
    now = utc_now()
    step_id = "custom-" + uuid.uuid4().hex
    with user_connection(username) as connection:
        connection.execute(
            "INSERT INTO custom_steps (id, name, category, created_at)"
            " VALUES (?, ?, ?, ?)",
            (step_id, str(name)[:120], str(category), now),
        )
    return {
        "id": step_id,
        "name": str(name)[:120],
        "category": str(category),
        "created_at": now,
    }


def remove_custom_step(username, step_id):
    if not username:
        return False
    with user_connection(username) as connection:
        cursor = connection.execute(
            "DELETE FROM custom_steps WHERE id = ?", (step_id,)
        )
    return cursor.rowcount > 0


# ---------------------------------------------------------------------------
# Daily completion progress
# ---------------------------------------------------------------------------

def get_completions(username=None, day=None):
    if not username:
        return {}
    day = day or local_day()
    with user_connection(username) as connection:
        rows = connection.execute(
            "SELECT * FROM routine_completions WHERE day = ?", (day,)
        ).fetchall()
    return {
        f"{row['mode']}:{row['item_key']}": bool(row["completed"])
        for row in rows
    }


def set_completion(username, day, mode, item_key, completed):
    if not username:
        raise ValueError("A signed-in account is required to save progress.")
    with user_connection(username) as connection:
        connection.execute(
            """
            INSERT INTO routine_completions (day, mode, item_key, completed, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(day, mode, item_key)
            DO UPDATE SET completed = excluded.completed, updated_at = excluded.updated_at
            """,
            (day, mode, item_key, 1 if completed else 0, utc_now()),
        )
    return {"day": day, "mode": mode, "item_key": item_key, "completed": bool(completed)}


def _mode_steps(items, mode):
    if mode == "AM":
        return items
    return [item for item in items if item["category"].strip().lower() != "sunscreen"]


def completion_rates_for_day(username, day):
    items = list_routine_items(username)
    custom = [
        {"id": step["id"], "category": step["category"]}
        for step in list_custom_steps(username)
    ]
    all_items = items + custom
    if not username:
        rows = []
    else:
        with user_connection(username) as connection:
            rows = connection.execute(
                "SELECT mode, item_key, completed FROM routine_completions"
                " WHERE day = ?",
                (day,),
            ).fetchall()
    done = {(row["mode"], row["item_key"]): bool(row["completed"]) for row in rows}

    result = {}
    for mode in ("AM", "PM"):
        steps = _mode_steps(all_items, mode)
        completed = sum(1 for step in steps if done.get((mode, step["id"])))
        total = len(steps)
        result[mode] = {
            "completed": completed,
            "total": total,
            "percent": round(100 * completed / total) if total else 0,
        }
    parts = [result[mode]["percent"] for mode in ("AM", "PM") if result[mode]["total"]]
    result["overall"] = round(sum(parts) / len(parts)) if parts else 0
    return result


def completion_history(username=None, days=7):
    from datetime import timedelta

    today = date.today()
    history = []
    for offset in range(days - 1, -1, -1):
        day = (today - timedelta(days=offset)).isoformat()
        rates = completion_rates_for_day(username, day)
        history.append(
            {
                "day": day,
                "label": (today - timedelta(days=offset)).strftime("%a"),
                "am": rates["AM"],
                "pm": rates["PM"],
                "overall": rates["overall"],
            }
        )
    return history


ROUTINE_BADGE_THRESHOLD = 70
ROUTINE_BADGE_DAYS = 7
ROUTINE_BADGE_TARGET = 4
ROUTINE_BADGE_MILESTONES = (
    "7-Day Glow",
    "Second Ritual Badge",
    "Third Ritual Badge",
    "Enthusiast of DermaVision AI",
)


def _completion_overall_by_day(username=None):
    """Return each saved day's overall routine completion percentage.

    Only steps that still exist in the account's current routine count, which
    matches the day-by-day view in ``completion_rates_for_day``.
    """
    if not username:
        return {}

    items = list_routine_items(username)
    custom = [
        {"id": step["id"], "category": step["category"]}
        for step in list_custom_steps(username)
    ]
    all_items = items + custom
    mode_steps = {mode: _mode_steps(all_items, mode) for mode in ("AM", "PM")}
    mode_ids = {
        mode: {step["id"] for step in steps} for mode, steps in mode_steps.items()
    }
    totals = {mode: len(steps) for mode, steps in mode_steps.items()}
    if not any(totals.values()):
        return {}

    with user_connection(username) as connection:
        rows = connection.execute(
            "SELECT day, mode, item_key, completed FROM routine_completions"
        ).fetchall()

    days_seen = set()
    done_by_day = {}
    for row in rows:
        day = row["day"]
        mode = row["mode"]
        days_seen.add(day)
        if not row["completed"] or mode not in totals or not totals[mode]:
            continue
        item_key = row["item_key"]
        if item_key not in mode_ids[mode]:
            continue
        done_by_day.setdefault(day, {}).setdefault(mode, set()).add(item_key)

    overall = {}
    for day in days_seen:
        parts = []
        for mode in ("AM", "PM"):
            if not totals[mode]:
                continue
            completed = len(done_by_day.get(day, {}).get(mode, ()))
            parts.append(round(100 * completed / totals[mode]))
        if parts:
            overall[day] = round(sum(parts) / len(parts))
    return overall


def routine_badges(username=None, today=None):
    """Summarise weekly routine badges and the DermaVision enthusiast title.

    A badge is earned for every complete run of seven consecutive days where
    the routine reaches at least 70% completion. Four badges unlock the
    "Enthusiast of DermaVision AI" title.
    """
    from datetime import timedelta

    today = today or date.today()
    milestones = []
    if not username:
        for index, label in enumerate(ROUTINE_BADGE_MILESTONES, start=1):
            milestones.append(
                {
                    "badge": index,
                    "label": label,
                    "days": index * ROUTINE_BADGE_DAYS,
                    "earned": False,
                }
            )
        return {
            "count": 0,
            "needed": ROUTINE_BADGE_TARGET,
            "title": "",
            "is_enthusiast": False,
            "progress_days": 0,
            "next_badge_in": ROUTINE_BADGE_DAYS,
            "streak_days": 0,
            "milestones": milestones,
        }

    overall = _completion_overall_by_day(username)
    qualifying = []
    for day, value in overall.items():
        if value < ROUTINE_BADGE_THRESHOLD:
            continue
        try:
            qualifying.append(date.fromisoformat(day))
        except ValueError:
            continue
    qualifying.sort()

    runs = []
    current = []
    for day in qualifying:
        if current and (day - current[-1]).days == 1:
            current.append(day)
        else:
            if current:
                runs.append(current)
            current = [day]
    if current:
        runs.append(current)

    count = sum(len(run) // ROUTINE_BADGE_DAYS for run in runs)

    streak = 0
    yesterday = today - timedelta(days=1)
    for run in reversed(runs):
        if run[-1] in (today, yesterday):
            streak = len(run)
            break

    progress = streak % ROUTINE_BADGE_DAYS
    next_badge_in = ROUTINE_BADGE_DAYS - progress if progress else ROUTINE_BADGE_DAYS
    is_enthusiast = count >= ROUTINE_BADGE_TARGET

    for index, label in enumerate(ROUTINE_BADGE_MILESTONES, start=1):
        milestones.append(
            {
                "badge": index,
                "label": label,
                "days": index * ROUTINE_BADGE_DAYS,
                "earned": count >= index,
            }
        )

    return {
        "count": count,
        "needed": ROUTINE_BADGE_TARGET,
        "title": "Enthusiast of DermaVision AI" if is_enthusiast else "",
        "is_enthusiast": is_enthusiast,
        "progress_days": progress,
        "next_badge_in": next_badge_in,
        "streak_days": streak,
        "milestones": milestones,
    }


def streak_days(username=None):
    from datetime import timedelta

    today = date.today()
    streak = 0
    # A day only counts once its routine is at least 70% complete. Today is
    # allowed to be incomplete without breaking yesterday's streak.
    for offset in range(0, 60):
        day = (today - timedelta(days=offset)).isoformat()
        rates = completion_rates_for_day(username, day)
        if rates["overall"] >= 70:
            streak += 1
        elif offset == 0:
            continue
        else:
            break
    return streak


def dashboard_stats(username=None):
    scans = list_scans(username, 100)
    scores = [scan["score"] for scan in scans]
    items = list_routine_items(username)
    return {
        "scan_count": len(scans),
        "routine_count": len(items) + len(list_custom_steps(username)),
        "average_score": round(sum(scores) / len(scores)) if scores else None,
        "best_score": max(scores) if scores else None,
        "latest_score": scans[0]["score"] if scans else None,
        "streak_days": streak_days(username),
    }
