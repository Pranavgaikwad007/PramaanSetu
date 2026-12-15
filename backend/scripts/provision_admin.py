"""Private one-time CLI utility to provision the PramaanSetu SUPER_ADMIN account.

Usage (from backend/ directory with .venv activated):
    python scripts/provision_admin.py --email admin@pramaansetu.com --name "Platform Administrator"

The password is never hardcoded; it is read securely via interactive prompt (`getpass`)
or the `PRAMAANSETU_ADMIN_INIT_PASSWORD` environment variable.
"""

from __future__ import annotations

import argparse
import getpass
import os
import sys
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import func, select

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings  # noqa: E402
from app.core.database import get_session_factory  # noqa: E402
from app.integrations.supabase.auth import admin_create_auth_user, admin_delete_auth_user  # noqa: E402
from app.models.enums import AccountStatus, AuditOutcome, RoleGrantStatus, UserRoleType  # noqa: E402
from app.models.identity import Profile, UserRole  # noqa: E402
from app.services.audit_service import record_audit_event  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Provision PramaanSetu SUPER_ADMIN account.")
    parser.add_argument("--email", default="admin@pramaansetu.com", help="Administrator email")
    parser.add_argument("--name", default="PramaanSetu Administrator", help="Display name")
    args = parser.parse_args()

    email = args.email.strip().lower()
    settings = get_settings()
    factory = get_session_factory(settings)
    if factory is None:
        print("ERROR: DATABASE_URL is not configured in backend/.env.", file=sys.stderr)
        return 1

    with factory() as db:
        existing = db.scalar(select(Profile).where(func.lower(Profile.email) == email))
        if existing is not None:
            print(f"Profile for {email} already exists (user_id={existing.id}).")
            has_admin = db.scalar(
                select(UserRole).where(
                    UserRole.user_id == existing.id,
                    UserRole.role == UserRoleType.SUPER_ADMIN,
                    UserRole.status == RoleGrantStatus.ACTIVE,
                )
            )
            if has_admin is not None:
                print("SUPER_ADMIN role is already active. No changes made.")
                return 0
            db.add(
                UserRole(
                    user_id=existing.id,
                    role=UserRoleType.SUPER_ADMIN,
                    is_primary=True,
                    status=RoleGrantStatus.ACTIVE,
                    granted_at=datetime.now(UTC),
                )
            )
            db.commit()
            print("Granted SUPER_ADMIN role to existing profile.")
            return 0

    password = os.environ.get("PRAMAANSETU_ADMIN_INIT_PASSWORD", "").strip()
    if not password:
        password = getpass.getpass(f"Enter password for {email} (min 10 chars): ")
        confirm = getpass.getpass("Confirm administrator password: ")
        if password != confirm:
            print("ERROR: Passwords do not match.", file=sys.stderr)
            return 1

    if len(password) < 10:
        print("ERROR: Administrator password must be at least 10 characters.", file=sys.stderr)
        return 1

    auth_user = admin_create_auth_user(
        settings,
        email=email,
        password=password,
        full_name=args.name.strip(),
        email_confirm=True,
        app_metadata={"role": "SUPER_ADMIN"},
    )

    now = datetime.now(UTC)
    with factory() as db:
        try:
            db.add(
                Profile(
                    id=auth_user.id,
                    email=email,
                    full_name=args.name.strip(),
                    account_status=AccountStatus.ACTIVE,
                    email_verified_at=now,
                    mfa_enabled=False,
                )
            )
            db.add(
                UserRole(
                    user_id=auth_user.id,
                    role=UserRoleType.SUPER_ADMIN,
                    is_primary=True,
                    status=RoleGrantStatus.ACTIVE,
                    granted_at=now,
                )
            )
            record_audit_event(
                db,
                actor_user_id=auth_user.id,
                actor_role=UserRoleType.SUPER_ADMIN.value,
                action="SUPER_ADMIN_PROVISIONED",
                resource_type="profile",
                resource_id=str(auth_user.id),
                outcome=AuditOutcome.SUCCESS,
                metadata={"provision_method": "cli_script"},
            )
            db.commit()
        except Exception as exc:
            db.rollback()
            admin_delete_auth_user(settings, auth_user.id)
            print(f"ERROR: Failed to provision PostgreSQL admin record: {exc}", file=sys.stderr)
            return 1

    print(f"Successfully provisioned SUPER_ADMIN account for {email} (user_id={auth_user.id}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
