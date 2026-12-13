from datetime import UTC, datetime


def now():
    # SQLite stores naive datetimes. All such values here represent UTC.
    return datetime.now(UTC).replace(tzinfo=None)


def iso(value):
    return value.isoformat(timespec="microseconds") + "Z" if value else None
