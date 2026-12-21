"""UniLine Management CLI — Create Super Admin securely (no hardcoded admin/admin)."""
import argparse
import getpass
import sys

from app.database.session import AcademicSessionLocal, AuthSessionLocal, init_all_databases
from app.models.academic import Profile
from app.models.auth import User, UserRole
from app.security.crypto import hash_password


def create_super_admin(username: str, email: str, password: str, first_name: str, last_name: str) -> None:
    init_all_databases()
    auth_db = AuthSessionLocal()
    academic_db = AcademicSessionLocal()
    try:
        existing = auth_db.query(User).filter((User.username == username) | (User.email == email.lower())).first()
        if existing:
            print(f"[ERROR] User '{username}' or email '{email}' already exists.")
            sys.exit(1)

        if len(password) < 8:
            print("[ERROR] Password must be at least 8 characters long.")
            sys.exit(1)

        user = User(
            username=username.strip(),
            email=email.lower().strip(),
            password_hash=hash_password(password),
            role=UserRole.ADMIN,
            is_active=True,
            is_super_admin=True,
            must_change_password=False,
        )
        auth_db.add(user)
        auth_db.commit()
        auth_db.refresh(user)

        profile = Profile(
            auth_user_id=user.id,
            first_name=first_name.strip(),
            last_name=last_name.strip(),
        )
        academic_db.add(profile)
        academic_db.commit()
        print(f"[OK] Super Admin '{user.username}' created successfully (ID: {user.id}).")
    finally:
        auth_db.close()
        academic_db.close()


def main():
    parser = argparse.ArgumentParser(description="UniLine Admin CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    p_admin = sub.add_parser("create-admin", help="Create a Super Administrator account")
    p_admin.add_argument("--username", required=True)
    p_admin.add_argument("--email", required=True)
    p_admin.add_argument("--first-name", default="System")
    p_admin.add_argument("--last-name", default="Administrator")
    p_admin.add_argument("--password", default=None, help="If omitted, prompts securely")

    args = parser.parse_args()
    if args.command == "create-admin":
        pwd = args.password or getpass.getpass("Enter Super Admin password (min 8 chars): ")
        create_super_admin(args.username, args.email, pwd, args.first_name, args.last_name)


if __name__ == "__main__":
    main()
