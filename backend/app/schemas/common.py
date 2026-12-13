from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]
About = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Avatar = Literal["blue", "violet", "rose", "orange", "green", "teal", "indigo", "gold"]
ID = Annotated[str, AfterValidator(lambda value: str(UUID(value)))]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class UserId(Input):
    user_id: ID
