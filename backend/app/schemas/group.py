from pydantic import Field, model_validator

from .common import ID, About, Avatar, Input, Name


class NewGroup(Input):
    name: Name
    invite: bool = False
    avatar_url: Avatar | None = None
    timer: int = Field(0, ge=0, le=2419200)
    member_ids: list[ID] = Field(min_length=1, max_length=50)


class GroupBatch(Input):
    member_ids: list[ID] = Field(min_length=1, max_length=50)
    invite: bool = True


class Join(Input):
    key: ID


class EditGroup(Input):
    timer: int = Field(0, ge=0, le=2419200)
    link: bool = False
    allow_add: bool = False
    name: Name | None = None
    description: About | None = None
    avatar_url: Avatar | None = None

    @model_validator(mode="after")
    def check_name(self):
        if "name" in self.model_fields_set and not self.name:
            raise ValueError("Enter a group name.")
        return self
