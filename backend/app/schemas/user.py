from pydantic import model_validator

from .common import About, Avatar, Input, Name


class Profile(Input):
    display_name: Name | None = None
    avatar_url: Avatar | None = None
    about: About | None = None

    @model_validator(mode="after")
    def check_name(self):
        if "display_name" in self.model_fields_set and not self.display_name:
            raise ValueError("Enter a display name.")
        return self
