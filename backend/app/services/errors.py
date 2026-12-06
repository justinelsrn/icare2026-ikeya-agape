"""Domain errors raised by services; `app.main` maps them to HTTP responses."""


class NotFoundError(LookupError):
    """A requested entity (LGU, metric, year) does not exist in the loaded data."""


class DataNotLoadedError(LookupError):
    """A table the endpoint needs was not built; run the pipeline."""
