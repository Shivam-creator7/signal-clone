import base64
import re
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]
About = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
AVATAR_COLORS = {"blue", "violet", "rose", "orange", "green", "teal", "indigo", "gold"}
DATA_IMAGE_RE = re.compile(r"^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$")


def validate_avatar(value: str) -> str:
    if value in AVATAR_COLORS:
        return value
    match = DATA_IMAGE_RE.fullmatch(value)
    if not match:
        raise ValueError("Choose an avatar color or PNG/JPEG/WebP image.")
    try:
        raw = base64.b64decode(match.group(2), validate=True)
    except Exception as exc:
        raise ValueError("Invalid avatar image data.") from exc
    if not 1 <= len(raw) <= 262144:
        raise ValueError("Profile photo must be 256 KB or smaller.")
    return value


Avatar = Annotated[str, AfterValidator(validate_avatar)]
ID = Annotated[str, AfterValidator(lambda value: str(UUID(value)))]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class UserId(Input):
    user_id: ID
