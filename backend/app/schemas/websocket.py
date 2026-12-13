from pydantic import Field

from .common import ID, Input


class Event(Input):
    event: str = Field(max_length=40)
    data: dict
    sent_at: str | None = None


class Typing(Input):
    conversation_id: ID


class Delivery(Input):
    message_id: ID


class ReadEvent(Typing):
    through_message_id: ID
