import base64
import binascii
from typing import Literal

from pydantic import Field, model_validator

from .common import ID, Input


class Attachment(Input):
    name: str = Field(min_length=1, max_length=160, pattern=r"^[^/\\\x00-\x1f]+$")
    media_type: Literal[
        "image/png",
        "image/jpeg",
        "image/webp",
        "application/pdf",
        "text/plain",
        "application/octet-stream",
    ]
    data: str = Field(min_length=1, max_length=1398104)

    @model_validator(mode="after")
    def validate_data(self):
        try:
            raw = base64.b64decode(self.data, validate=True)
        except (ValueError, binascii.Error):
            raise ValueError("Invalid attachment data.") from None
        if not raw or len(raw) > 1048576:
            raise ValueError("Attachments must be between 1 byte and 1 MB.")
        signatures = {
            "image/png": b"\x89PNG\r\n\x1a\n",
            "image/jpeg": b"\xff\xd8\xff",
            "application/pdf": b"%PDF-",
        }
        if self.media_type in signatures and not raw.startswith(
            signatures[self.media_type]
        ):
            raise ValueError("File content does not match its type.")
        if self.media_type == "image/webp" and not (
            raw.startswith(b"RIFF") and raw[8:12] == b"WEBP"
        ):
            raise ValueError("Invalid WebP image.")
        return self


class Reaction(Input):
    emoji: Literal["❤️", "👍", "👎", "😂", "😮", "😢"] | None = None


class EditMessage(Input):
    content: str = Field(min_length=1, max_length=4000, pattern=r"^[^\x00]+$")


class NewMessage(Input):
    attachment: Attachment | None = None
    reply_to_id: ID | None = None
    client_message_id: ID
    content: str = Field(min_length=1, max_length=4000, pattern=r"^[^\x00]+$")


class Delivered(Input):
    message_ids: list[ID] = Field(min_length=1, max_length=100)


class Read(Input):
    through_message_id: ID
