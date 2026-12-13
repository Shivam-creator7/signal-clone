from typing import Literal

from pydantic import Field, model_validator

from .common import Input


class Cursor(Input):
    before: int | None = Field(None, ge=0, lt=2**63)
    after: int | None = Field(None, ge=0, lt=2**63)
    limit: int = Field(30, ge=1, le=100)

    @model_validator(mode="after")
    def one_direction(self):
        if self.before is not None and self.after is not None:
            raise ValueError("Choose before or after.")
        return self


MuteDuration = Literal["1h", "8h", "24h", "7d", "always"]


class ConversationStateUpdate(Input):
    marked_unread: bool | None = None
    pinned: bool | None = None
    muted: bool | None = None
    mute_duration: MuteDuration | None = None
    archived: bool | None = None
