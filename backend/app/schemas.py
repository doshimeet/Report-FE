"""The payload models: the API contract in code."""
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, StringConstraints, field_validator, model_validator
from pydantic_core import PydanticCustomError

from app.report_intent import OutputLayout

Timestamp = Annotated[datetime, PlainSerializer(lambda t: t.strftime("%Y-%m-%dT%H:%M:%SZ"), return_type=str)]
ReportStatus = Literal["intake", "planning", "outline", "generating", "draft", "finalised"]


class Model(BaseModel):
    """A field that is not in the contract is an error, in a request and in a config file."""
    model_config = ConfigDict(extra="forbid")


class User(Model):
    id: str
    name: str
    email: str
    roles: list[str]


class WidgetRecipe(Model):
    type: Literal["kpi", "narrative", "chart", "table"]
    width: Literal["full", "half", "third"]


class PageRecipe(Model):
    title: Annotated[str, StringConstraints(min_length=1, max_length=200)]
    columns: int = Field(ge=1, le=3)
    widgets: list[WidgetRecipe]


class ReportType(Model):
    """A kind of report and the pages a report of that kind starts with. A page with no widget starts empty."""
    id: str
    name: str
    enabled: bool
    min_economies: int = Field(1, ge=1)
    pages: list[PageRecipe] = Field(min_length=1)


class Source(Model):
    """A data source, and the module that speaks to it."""
    id: str
    name: str
    module: str
    enabled: bool


class Persona(Model):
    id: str
    version: int
    name: str
    audience: str
    tone: str
    length: str
    outline: list[str]


class PersonaRef(Model):
    id: str
    version: int


class IndicatorRef(Model):
    source: str = "data360"
    database: str
    id: str


class Period(Model):
    from_: int = Field(alias="from")
    to: int

    @field_validator("to")
    @classmethod
    def not_before_the_first_year(cls, to, info):
        if "from_" in info.data and to < info.data["from_"]:
            raise PydanticCustomError("period_order", "The last year cannot be before the first year.")
        return to


class Intake(Model):
    request: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    report_type: str
    persona: PersonaRef
    audience: str
    tone: str
    length: str
    economies: list[str] = Field(max_length=50)
    indicators: list[IndicatorRef] = Field(max_length=50)
    period: Period
    mode: Literal["freeform", "guided"] | None = Field(default=None, exclude_if=lambda value: value is None)
    output_layout: OutputLayout | None = Field(default=None, exclude_if=lambda value: value is None)

    @field_validator("economies")
    @classmethod
    def at_least_one_economy(cls, economies, info):
        if not economies and info.data.get("report_type") != "scratch":
            raise PydanticCustomError("no_economy", "Pick at least one economy.")
        if len(set(economies)) < len(economies):
            raise PydanticCustomError("economy_twice", "Name each economy once.")
        return economies

    @field_validator("indicators")
    @classmethod
    def each_indicator_once(cls, indicators):
        # The plan makes a key figure, a chart and a table for each indicator, so one named twice would show twice.
        named = [(one.source, one.database, one.id) for one in indicators]
        if len(set(named)) < len(named):
            raise PydanticCustomError("indicator_twice", "Name each indicator once.")
        return indicators


class CreateReport(Model):
    title: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None = None
    intake: Intake


class Owner(Model):
    id: str
    name: str


class Verified(Model):
    n: int
    m: int


class VersionRef(Model):
    id: str
    number: int
    event: str


class CheckSummary(Model):
    run_id: str
    decision: Literal["pass", "fail"]
    blocking: int
    warn: int
    info: int


class Version(VersionRef):
    created_at: Timestamp
    verified: Verified | None
    checks: CheckSummary | None = None


class Finding(Model):
    rule: str
    severity: Literal["info", "warn", "blocking"]
    message: str
    widget_id: str | None
    claim_id: str | None


class CheckRun(Model):
    id: str
    version_id: str
    rules_version: int
    enforced: bool
    decision: Literal["pass", "fail"]
    created_at: Timestamp
    counts: dict[str, int]
    findings: list[Finding]


class Rule(Model):
    id: str
    severity: Literal["info", "warn", "blocking"]
    title: str


class Checks(Model):
    version: int
    # Off: the checks report. On: a blocking finding stops the export of the version.
    enforce: bool
    rules: list[Rule]


class Proposal(Model):
    """What the AI model made of a widget on request. title, content and insight are null where nothing would change."""
    id: str
    widget_id: str
    instruction: str
    status: Literal["pending", "accepted", "rejected"]
    title: str | None
    content: dict | None
    insight: dict | None
    verified: Verified | None
    created_at: Timestamp
    decided_at: Timestamp | None


class IndicatorPlan(IndicatorRef):
    name: str


WidgetDisplay = Literal["line", "bar", "area", "pie", "scatter", "map", "stats"]


class WidgetPlan(Model):
    indicator: IndicatorPlan
    economies: list[str]
    period: Period
    unit: str | None = Field(default=None, exclude_if=lambda value: value is None)
    query: dict | None = Field(default=None, exclude_if=lambda value: value is None)
    display: WidgetDisplay | None = Field(default=None, exclude_if=lambda value: value is None)
    additional_indicators: list[IndicatorPlan] = Field(default_factory=list, exclude_if=lambda value: not value)


class Widget(Model):
    id: str
    type: Literal["kpi", "narrative", "chart", "table", "studio"]
    title: str
    state: Literal["planned", "generating", "failed", "draft", "finalised", "hidden"]
    width: Literal["full", "half", "third"]
    row_version: int
    schema_version: int
    source_line: str | None = None
    verified: Verified | None = None
    failure: dict | None = None
    plan: WidgetPlan | None = None
    content: dict | None = None
    insight: dict | None = None
    proposal: Proposal | None = None


class CanvasBox(Model):
    x: int = Field(ge=-100000, le=100000)
    y: int = Field(ge=-100000, le=100000)
    width: int = Field(ge=48, le=12000)
    height: int = Field(ge=32, le=12000)


class CanvasAppearance(Model):
    fill: Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")] | None = None
    border: Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")] | None = None
    border_width: int | None = Field(default=None, ge=0, le=24, exclude_if=lambda value: value is None)
    border_style: Literal["solid", "dashed", "dotted"] | None = Field(default=None, exclude_if=lambda value: value is None)
    border_radius: int | None = Field(default=None, ge=0, le=64, exclude_if=lambda value: value is None)
    padding: int | None = Field(default=None, ge=0, le=64)
    show_title: bool | None = None


class Placement(Model):
    id: str
    x: int = Field(default=0, ge=0, le=11)
    y: int = Field(default=0, ge=0, le=12000)
    width: int = Field(default=12, ge=1, le=12)
    height: int = Field(default=224, ge=96, le=1200)
    box: CanvasBox | None = Field(default=None, exclude_if=lambda value: value is None)
    appearance: CanvasAppearance | None = Field(default=None, exclude_if=lambda value: value is None)

    @model_validator(mode="after")
    def fits_page(self):
        if self.x + self.width > 12:
            raise ValueError("The widget must fit inside its group.")
        return self


class GroupLayout(Model):
    id: str
    title: str = Field(min_length=1, max_length=200)
    layout: Literal["stack", "columns", "free"] = "stack"
    widgets: list[Placement] = Field(max_length=120)
    box: CanvasBox | None = Field(default=None, exclude_if=lambda value: value is None)


class SectionLayout(Model):
    id: str
    title: str = Field(min_length=1, max_length=200)
    hidden: bool = Field(default=False, exclude_if=lambda value: not value)
    groups: list[GroupLayout] = Field(min_length=1, max_length=100)
    box: CanvasBox | None = Field(default=None, exclude_if=lambda value: value is None)
    loose: bool = Field(default=False, exclude_if=lambda value: not value)
    auto_fit: bool = True
    appearance: CanvasAppearance | None = Field(default=None, exclude_if=lambda value: value is None)


class Page(Model):
    id: str
    title: str
    columns: int
    widgets: list[Widget]
    sections: list[SectionLayout] = Field(default_factory=list)
    frame: CanvasBox | None = Field(default=None, exclude_if=lambda value: value is None)


class ReportSummary(Model):
    id: str
    title: str
    status: ReportStatus
    updated_at: Timestamp
    verified: Verified | None = None


class Report(Model):
    id: str
    title: str
    status: ReportStatus
    row_version: int
    created_at: Timestamp
    updated_at: Timestamp
    owner: Owner
    intake: Intake
    verified: Verified | None = None
    current_version: VersionRef | None = None
    pages: list[Page] = []
    claims: dict = {}


class Named(Model):
    id: str
    name: str


class Coded(Model):
    code: str
    name: str


class EconomyMatch(Coded):
    is_group: bool
    score: int


class IndicatorMatch(Model):
    database: Named
    id: str
    name: str
    periodicity: str | None
    # The first and the last year with values, as Data360 writes them: "1960-2024".
    years: str | None
    # Whether the economy asked about has values. null when no economy was named.
    available: bool | None


class ClaimSource(Named):
    version: str | None
    source_row_id: str


class Verdict(Model):
    status: str
    policy: dict
    verifier: dict
    checked_at: Timestamp


class Claim(Model):
    """One value with what is needed to say where it came from."""
    id: str
    origin: str
    kind: str
    value: str
    unit: Coded
    multiplier: int
    observation_status: str | None
    indicator: Named
    database: Named
    economy: Coded
    period: str
    disaggregations: dict
    source: ClaimSource
    retrieved_at: Timestamp
    fingerprint: str
    evidence_url: str
    methodology: str | None
    license: str | None
    verdict: Verdict | None = None


class Sent(BaseModel):
    """A request that sends a whole object back. Only the fields named here are read."""
    model_config = ConfigDict(extra="ignore")


class WidgetRef(Sent):
    id: str


class PageRef(Sent):
    id: str
    widgets: list[WidgetRef] = Field(max_length=200)


class NewPage(Sent):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] = "New page"
    columns: int = Field(2, ge=1, le=3)


class Placed(Sent):
    id: str
    width: Literal["full", "half", "third"] | None = None


class LayoutEdit(Sent):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    columns: int | None = Field(None, ge=1, le=3)
    widgets: list[Placed] | None = Field(None, max_length=200)


class OutlineEdit(Sent):
    row_version: int
    pages: list[PageRef] = Field(max_length=50)


class TextStyle(Model):
    bold: bool | None = None
    italic: bool | None = None
    underline: bool | None = None
    strike: bool | None = None
    size: int | None = Field(default=None, ge=10, le=96)
    color: Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")] | None = None
    family: Literal["sans", "serif", "mono"] | None = None


class Text(Model):
    text: Annotated[str, StringConstraints(max_length=5000)]
    style: TextStyle | None = Field(default=None, exclude_if=lambda value: value is None)


class Number(Model):
    """A number in text. It names its claim. The server decides verified, whatever is sent."""
    claim: Annotated[str, StringConstraints(max_length=40)]
    display: Annotated[str, StringConstraints(max_length=40)]
    verified: bool = False
    style: TextStyle | None = Field(default=None, exclude_if=lambda value: value is None)


class Block(Model):
    type: Literal["paragraph", "heading", "heading1", "heading2", "quote", "bullets", "numbered", "rule"]
    children: list[Number | Text] = Field(max_length=500)
    align: Literal["start", "center", "end", "justify"] | None = Field(default=None, exclude_if=lambda value: value is None)


class TextContent(Model):
    blocks: list[Block] = Field(max_length=200)
    format: Literal["richtext"] | None = Field(default=None, exclude_if=lambda value: value is None)
    author_edited: bool = Field(default=False, exclude_if=lambda value: not value)


class ChartEdit(Model):
    chart_type: str


StudioKind = Literal["image", "video", "audio", "value", "manual-table", "manual-chart", "shape", "icon",
                     "line-rule", "connector", "container", "page-break", "contents", "footnote", "sources",
                     "filter", "link", "view-switcher"]
StudioColor = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")]
WidgetReference = Annotated[str, StringConstraints(pattern=r"^wid_[a-zA-Z0-9_-]+$", max_length=50)]


class StudioContent(Model):
    """Author content has its own fields and never creates a Data360 claim."""
    kind: StudioKind
    body: str = Field(default="", max_length=18000)
    label: str = Field(default="", max_length=500)
    caption: str = Field(default="", max_length=1000)
    credit: str = Field(default="", max_length=500)
    url: str = Field(default="", max_length=2048)
    image: str = Field(default="", max_length=2_800_000)
    color: StudioColor = "#103c5a"
    background: StudioColor | None = None
    align: Literal["left", "center", "right"] = "left"
    fit: Literal["contain", "cover"] = "contain"
    variant: Literal["rectangle", "ellipse", "diamond", "star", "circle", "square", "check", "arrow",
                     "bar", "line", "area", "triangle"] = "rectangle"
    layout: Literal["stack", "row", "columns", "grid", "layered"] = "stack"
    columns: int = Field(default=2, ge=1, le=6)
    first_column: int = Field(default=50, ge=15, le=85)
    gap: int = Field(default=12, ge=0, le=48)
    padding: int = Field(default=12, ge=0, le=48)
    font_size: int = Field(default=18, ge=10, le=72)
    stroke: int = Field(default=2, ge=1, le=16)
    targets: list[WidgetReference] = Field(default_factory=list, max_length=30)
    offsets: dict[WidgetReference, tuple[Annotated[int, Field(ge=0, le=300)], Annotated[int, Field(ge=0, le=240)]]] = Field(default_factory=dict, max_length=30)
    selection: str = Field(default="", max_length=500)
    field: Literal["economy", "period"] = "economy"

    @field_validator("url")
    @classmethod
    def public_link(cls, value):
        from urllib.parse import urlsplit

        if value:
            url = urlsplit(value)
            if url.scheme not in ("https", "http") or not url.hostname or url.username or url.password:
                raise ValueError("Enter an HTTP or HTTPS URL.")
        return value

    @field_validator("image")
    @classmethod
    def validate_image(cls, value):
        if not value:
            return value
        from base64 import b64decode
        from binascii import Error
        from io import BytesIO

        from PIL import Image

        try:
            header, payload = value.split(",", 1)
            with Image.open(BytesIO(b64decode(payload, validate=True))) as image:
                if (header, image.format) not in (("data:image/png;base64", "PNG"), ("data:image/jpeg;base64", "JPEG")):
                    raise ValueError
                if image.width * image.height > 12_000_000:
                    raise ValueError
                image.verify()
        except (OSError, ValueError, Error, Image.DecompressionBombError):
            raise ValueError("Use a valid PNG or JPEG of at most 12 megapixels and 2 MB.") from None
        return value


class WidgetSectionMove(Model):
    section_id: WidgetReference | None = None
    before_id: WidgetReference | None = None


class Insight(Model):
    children: list[Number | Text] = Field(max_length=100)


class DraftEdit(Model):
    """What the author changed in one widget. A field that is left out stays as it is."""
    row_version: int
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    state: Literal["draft", "hidden"] | None = None
    # Text: {"blocks": [...]}. Chart: {"chart_type": ...}. Checked against the type of the widget.
    content: dict | None = None
    # null removes the insight.
    insight: Insight | None = None


Instruction = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class Assist(Model):
    instruction: Instruction


class NewWidget(Model):
    """A widget to add to a page. by_hand makes an empty text for the author to write in."""
    page_id: str
    type: Literal["kpi", "narrative", "chart", "table", "studio"]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    width: Literal["full", "half", "third"] = "half"
    by_hand: bool = False
    # One of the report's indicators. Left out, the first one is used.
    indicator: IndicatorRef | None = None
    additional_indicators: list[IndicatorRef] = Field(default_factory=list, max_length=3)
    display: WidgetDisplay | None = None
    year: int | None = None
    period: Period | None = None
    economies: list[str] | None = Field(default=None, min_length=1, max_length=50)
    rich_text: bool = False
    studio: StudioContent | None = None
    section_id: WidgetReference | None = None
    after_widget_id: WidgetReference | None = None
    add_to_outline: bool = False
    # What the AI model should make of it. Needs a model.
    instruction: Instruction | None = None


class Created(Model):
    widget: Widget
    job_id: str | None


class JobAccepted(Model):
    job_id: str


Color = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")]


class BrandFonts(Model):
    # Paths under config/. A file that is not there leaves the PDF in Helvetica.
    regular: str
    bold: str


class BrandColors(Model):
    bar: Color
    heading: Color
    text: Color
    muted: Color
    table_head: Color
    line: Color
    note_fill: Color
    note_line: Color
    chart_grid: Color
    chart_text: Color
    # One per series of a chart, in order.
    chart: list[Color] = Field(min_length=1)


class Brand(Model):
    """How an exported file looks."""
    name: Annotated[str, StringConstraints(min_length=1)]
    # A path under config/, or empty for no logo.
    logo: str
    # A line at the foot of every page, such as a classification. Empty prints the title and the version there.
    footer: str
    fonts: BrandFonts
    colors: BrandColors


class Limits(Model):
    version: int
    tokens_per_person_per_day: int = Field(gt=0)


class Spent(Model):
    calls: int
    tokens: int


class UsageToday(Spent):
    day: date
    cap: int
    ai_work_stopped: bool


class AiWork(Model):
    stopped: bool
    reason: str | None
    changed_by: str | None
    changed_at: Timestamp | None


class SwitchChange(Model):
    stopped: bool
    reason: str | None = Field(None, max_length=300)


class ExportAccepted(JobAccepted):
    export_id: str


class Progress(Model):
    done: int
    total: int


class JobWidget(Model):
    widget_id: str
    state: str
    stage: str | None


class JobError(Model):
    code: str
    message: str


class Suggestion(Model):
    """A widget the AI model suggests adding, and why. type and indicator go to POST /widgets as they are."""
    type: Literal["kpi", "chart", "table"]
    indicator: IndicatorRef
    name: str
    reason: str


class Job(Model):
    id: str
    kind: Literal["plan", "generate", "assist", "suggest", "export", "refresh"]
    status: Literal["queued", "running", "succeeded", "failed", "cancelled"]
    report_id: str
    widget_id: str | None = None
    export_id: str | None = None
    published_version_id: str | None = Field(default=None, exclude_if=lambda value: value is None)
    progress: Progress
    widgets: list[JobWidget] = []
    error: JobError | None = None
    created_at: Timestamp
    updated_at: Timestamp
