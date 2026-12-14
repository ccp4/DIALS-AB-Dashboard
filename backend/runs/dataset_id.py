"""The composite `"dataset/sample"` id every per-sample extractor is addressed by,
and the `datasets.txt` manifest parsing it is derived from."""

from dataclasses import dataclass
from pathlib import PurePosixPath


@dataclass(frozen=True)
class DatasetSampleId:
    dataset: str
    sample: str
    # The sample's results directory, relative to the run directory. Not
    # derivable from the id: it mirrors the source data's layout, which
    # varies per project (see `parse_manifest`).
    relpath: str

    def __str__(self) -> str:
        return f"{self.dataset}/{self.sample}"

    def path(self, run_id: str) -> str:
        return f"{run_id}/{self.relpath}"


def _id_from_relpath(relpath: str, strip_data: bool) -> tuple[str, str]:
    """`dataset` is the top-level (project) directory, `sample` the rest.
    With `strip_data`, interior `data` components are dropped, so the legacy
    `{dataset}/data/{sample}` layout keeps its historical `dataset/sample` id."""
    parts = PurePosixPath(relpath).parts
    if len(parts) == 1:
        return parts[0], parts[0]
    rest = parts[1:]
    if strip_data:
        rest = tuple(p for p in rest[:-1] if p != "data") + rest[-1:]
    return parts[0], "/".join(rest)


def parse_manifest(text: str) -> list[DatasetSampleId]:
    """
    Parses a run's `datasets.txt`, in either format xia2-irrmc-h5 has written:

    - **Current**: `<results subdir>\\t<image>\\t<sweep bytes>` per line (the
      bytes column was added with image staging; earlier runs have only the
      first two). Only the first column is used. The results subdir is
      relative to the run directory and mirrors the source data's layout —
      `4cpc/4cpc/data/nat1_M7S2_3`, `5ssc/data/FRS012_08_1`,
      `sp13193j_4k61/194045_1_E1` are all valid.
    - **Legacy**: one absolute `.../{dataset}/data/{sample}_master.h5` per
      line, results in `{dataset}/data/{sample}`.

    Ids drop interior `data` components (so legacy ids are unchanged); if
    that would make two samples collide, those samples keep their full
    relpath as the id instead.
    """
    entries: list[str] = []
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        if "\t" in line:
            entries.append(line.split("\t", 1)[0].strip().strip("/"))
        else:
            master = PurePosixPath(line)
            dataset = master.parent.parent.name
            sample = master.name.removesuffix("_master.h5")
            entries.append(f"{dataset}/data/{sample}")

    stripped = [_id_from_relpath(r, strip_data=True) for r in entries]
    counts: dict[tuple[str, str], int] = {}
    for key in stripped:
        counts[key] = counts.get(key, 0) + 1

    result = []
    for relpath, key in zip(entries, stripped):
        if counts[key] > 1:
            key = _id_from_relpath(relpath, strip_data=False)
        result.append(DatasetSampleId(key[0], key[1], relpath))
    return result
