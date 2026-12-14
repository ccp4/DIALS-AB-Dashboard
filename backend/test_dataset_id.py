"""`parse_manifest` must read both `datasets.txt` formats xia2-irrmc-h5 has written."""

from runs.dataset_id import DatasetSampleId, parse_manifest


def test_legacy_master_paths_keep_historical_ids():
    text = "/work4/irrmc-h5/5rvh/data/AML012_16_2847_master.h5\n"
    assert parse_manifest(text) == [
        DatasetSampleId("5rvh", "AML012_16_2847", "5rvh/data/AML012_16_2847"),
    ]


def test_tab_separated_results_subdirs_of_any_depth():
    text = (
        "4cpc/4cpc/data/nat1_M7S2_3\t/x/4cpc/4cpc/data/nat1_M7S2_3_0001.cbf\n"
        "5ssc/data/FRS012_08_1\t/x/5ssc/data/FRS012_08_1_00001.cbf\n"
        "sp13193j_4k61/194045_1_E1\t/x/sp13193j_4k61/194045_1_E1_00001.cbf\n"
        "\n"
    )
    ids = parse_manifest(text)
    assert [str(i) for i in ids] == [
        "4cpc/4cpc/nat1_M7S2_3",
        "5ssc/FRS012_08_1",
        "sp13193j_4k61/194045_1_E1",
    ]
    assert [i.path("run") for i in ids] == [
        "run/4cpc/4cpc/data/nat1_M7S2_3",
        "run/5ssc/data/FRS012_08_1",
        "run/sp13193j_4k61/194045_1_E1",
    ]


def test_ids_that_would_collide_fall_back_to_full_relpath():
    text = "p/data/s\t/x/a.cbf\np/s\t/x/b.cbf\n"
    assert [str(i) for i in parse_manifest(text)] == ["p/data/s", "p/s"]


def test_three_column_manifest_with_sweep_bytes():
    # Since image staging, each line also carries the sweep's size in bytes.
    text = "4cpc/4cpc/data/nat1_M7S2_3\t/x/4cpc/4cpc/data/nat1_M7S2_3_00001.cbf\t22429610178\n"
    assert parse_manifest(text) == [
        DatasetSampleId("4cpc", "4cpc/nat1_M7S2_3", "4cpc/4cpc/data/nat1_M7S2_3"),
    ]
