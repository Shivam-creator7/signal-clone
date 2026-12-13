from pydantic import Field

from .common import ID, Input


class NewMessage(Input):
    client_message_id: ID
    content: str = Field(min_length=1, max_length=4000, pattern=r"^[^\x00]+$")


class Delivered(Input):
    message_ids: list[ID] = Field(min_length=1, max_length=100)


class Read(Input):
    through_message_id: ID
