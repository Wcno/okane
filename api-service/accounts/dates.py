import datetime

MONTHS = ("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic")


def spanish_day(day):
    """2026-11-01 as "1 nov 2026", the way the app writes dates."""
    return f"{day.day} {MONTHS[day.month - 1]} {day.year}"


# A record from before its Account opened only feeds the reports of its month; an
# earlier year is a slip of the keyboard, not history anyone keeps.
EARLIEST_HISTORICAL_DATE = datetime.date(2000, 1, 1)
DATE_TOO_OLD = f"La fecha no puede ser anterior al {spanish_day(EARLIEST_HISTORICAL_DATE)}."


def is_too_old(data, instance):
    """Whether checked `data` names a historical date before the limit; a date already kept stays valid."""
    kept = instance is not None and instance.date == data["date"]
    return data["historical"] and data["date"] < EARLIEST_HISTORICAL_DATE and not kept
