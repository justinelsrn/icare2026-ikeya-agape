from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import Source


class MetricInfo(BaseModel):
    key: str
    label: str
    unit: str | None
    description: str
    coverage: Literal["all", "ncr"] = Field(description="'ncr' metrics exist only for the 17 NCR LGUs (pilot)")
    years: list[int] = Field(description="Selectable fiscal years; empty for metrics that do not change by year")
    sources: list[Source]
    low_is_concern: bool = Field(description="True when a LOW value is the concern (class 5 = lowest values)")


class ClassRange(BaseModel):
    min: float
    max: float


class MetricValue(BaseModel):
    psgc: str
    value: float | None
    score_class: int | None = Field(description="1-5, 5 = most concern; None = not assessed")


class MapMetricResponse(BaseModel):
    metric: MetricInfo
    year: int | None
    class_counts: dict[str, int] = Field(description="LGUs per class '1'..'5' plus 'not_assessed', for the legend")
    class_ranges: dict[str, ClassRange] = Field(
        description="Lowest and highest value in each class '1'..'5' (numeric metrics only), for legend labels"
    )
    values: list[MetricValue]
