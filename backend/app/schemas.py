"""Request types for the API. Domain rules and messages live in the service modules."""
from pydantic import BaseModel, StrictBool, StrictInt, StrictStr


class ScamInput(BaseModel):
    message: StrictStr = ""


class ProfileInput(BaseModel):
    username: StrictStr = ""
    url: StrictStr = ""
    description: StrictStr | None = ""
    notes: StrictStr | None = ""
    account_age_days: StrictInt | StrictStr | None = None
    followers: StrictInt | StrictStr | None = None
    following: StrictInt | StrictStr | None = None


class IdentityInput(BaseModel):
    alias: StrictStr | None = ""
    consent: StrictBool = False


class AccountInput(BaseModel):
    category: StrictStr = ""
    platform: StrictStr = ""
    handle: StrictStr = ""


class AccountStatusInput(BaseModel):
    status: StrictStr | None = None


class ReportInput(BaseModel):
    reporter_name: StrictStr | None = ""
    contact: StrictStr | None = ""
    username: StrictStr | None = ""
    platform: StrictStr = ""
    profile_url: StrictStr | None = ""
    report_type: StrictStr = ""
    description: StrictStr | None = ""
    evidence_description: StrictStr | None = ""
