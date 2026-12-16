from typing import Generator
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class AuthBase(DeclarativeBase):
    """SQLAlchemy Declarative Base for uniline_auth database."""
    pass


class AcademicBase(DeclarativeBase):
    """SQLAlchemy Declarative Base for uniline_academic database."""
    pass


def _build_engine(database_url: str):
    is_sqlite = database_url.startswith("sqlite")
    connect_args = {"check_same_thread": False} if is_sqlite else {}
    engine = create_engine(
        database_url,
        pool_pre_ping=not is_sqlite,
        connect_args=connect_args,
        future=True,
    )
    if is_sqlite:
        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
    return engine


settings = get_settings()

auth_engine = _build_engine(settings.AUTH_DATABASE_URL)
academic_engine = _build_engine(settings.ACADEMIC_DATABASE_URL)

AuthSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=auth_engine)
AcademicSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=academic_engine)


def get_auth_db() -> Generator[Session, None, None]:
    db = AuthSessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_academic_db() -> Generator[Session, None, None]:
    db = AcademicSessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_all_databases() -> None:
    """Create tables in both separate databases (used for bootstrap/dev/tests)."""
    import app.models.auth  # noqa: F401
    import app.models.academic  # noqa: F401

    AuthBase.metadata.create_all(bind=auth_engine)
    AcademicBase.metadata.create_all(bind=academic_engine)
