from pydantic import Field

from .common import ID, Input


class Phone(Input):
    phone_number: str = Field(min_length=1, max_length=32)


class Verify(Input):
    challenge_id: ID
    otp: str = Field(pattern=r"^[0-9]{6}$")
