from datetime import date as Date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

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


FieldText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]


class ReviewFields(Input):
    date: Date | None = None
    effectiveDate: Date | None = None
    medicine: FieldText = ""
    condition: FieldText = ""
    patientName: FieldText = ""
    issuer: FieldText = ""
    clinician: FieldText = ""
    strength: FieldText = ""
    instructions: FieldText = ""
    followUp: FieldText = ""
    observation: FieldText = ""
    target: FieldText = ""
    sourceText: FieldText = ""
    page: int = Field(default=1, ge=1, le=20)
    action: Literal["Start", "Continue", "Change", "Stop", "Replace", "Reported", "Unclear"] = "Unclear"
    uncertain: bool = False
    resolvedMismatch: bool = False


class Review(ReviewFields):
    confirmed: Literal[True]
    corrects: int | None = Field(default=None, ge=0)


class Confirmation(Input):
    sourceId: Identifier
    attribution: ShortText
    confirmed: Literal[True]


class Draft(Input):
    patientId: Identifier
    assignee: Identifier
    title: ShortText
    due: Date | None = None
    sourceId: Identifier | None = None
    discrepancyId: Identifier | None = None
    confirmed: Literal[True] | None = None


class EvidenceAttachment(Input):
    sourceId: Identifier
    confirmed: Literal[True]


class Transition(Input):
    status: Literal["Assigned", "Accepted", "Completed", "Cancelled"]


class Question(Input):
    patientId: Identifier
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]
