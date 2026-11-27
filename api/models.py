from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints

Kind = Literal["Prescription", "Lab report", "Visit note"]
Identifier = Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9-]{1,64}$")]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Identity(Input):
    actor: Literal["anika", "papa", "rohan"]


class Relationship(Input):
    label: Annotated[str, StringConstraints(strip_whitespace=True, max_length=32)]


class Consent(Input):
    recipient: Identifier
    kind: Kind
    revoke: bool = False


class AccessRequest(Input):
    kind: Kind


class Review(Input):
    date: date
    medicine: ShortText
    condition: ShortText
    action: Literal["Start", "Continue", "Change", "Stop", "Unclear"]
    confirmed: Literal[True]


class Draft(Input):
    patientId: Identifier
    assignee: Identifier
    title: ShortText
    due: date | None = None
    sourceId: Identifier | None = None


class Transition(Input):
    status: Literal["Assigned", "Accepted", "Completed", "Cancelled"]


class Question(Input):
    patientId: Identifier
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]
