"""Validation of the data sent by the client."""

from datetime import date
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, model_validator

MAX_PARTICIPANTS = 1000
MAX_ID = 2**63 - 1  # SQLite's largest integer


def _real_date(value):
    try:
        date.fromisoformat(value)
    except ValueError:
        raise ValueError("This date does not exist") from None
    return value


def check_time_order(start_time, end_time):
    if end_time <= start_time:
        raise ValueError("End time must be later than start time")


DateText = Annotated[
    str, StringConstraints(pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"), AfterValidator(_real_date)
]
TimeText = Annotated[str, StringConstraints(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class OrderCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # strict=True rejects values such as "5", 2.0 or true.
    room_id: Annotated[int, Field(strict=True, ge=1, le=MAX_ID)]
    title: ShortText
    organizer: ShortText
    participants: Annotated[int, Field(strict=True, ge=1, le=MAX_PARTICIPANTS)]
    date: DateText
    start_time: TimeText
    end_time: TimeText

    @model_validator(mode="after")
    def _end_after_start(self):
        check_time_order(self.start_time, self.end_time)
        return self


class SlotQuery(BaseModel):
    """Query parameters of the available-rooms search."""

    model_config = ConfigDict(extra="forbid")

    date: DateText
    start_time: TimeText
    end_time: TimeText
    participants: Annotated[int, Field(ge=1, le=MAX_PARTICIPANTS)] = 1

    @model_validator(mode="after")
    def _end_after_start(self):
        check_time_order(self.start_time, self.end_time)
        return self
