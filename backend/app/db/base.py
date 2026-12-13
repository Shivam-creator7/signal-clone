from sqlalchemy import Column, DateTime, String
from sqlalchemy.orm import DeclarativeBase

from app.utils.ids import new_id
from app.utils.time import now


class Base(DeclarativeBase):
    pass


def primary_id():
    return Column(String(36), primary_key=True, default=new_id)


def created():
    return Column(DateTime, nullable=False, default=now)


def updated():
    return Column(DateTime, nullable=False, default=now, onupdate=now)
