import {
  Autocomplete,
  Box,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";

import LoadingState from "../LoadingState";
import { useAllRuns } from "../../hooks/useRunsApi";
import { useUrlParam } from "../../hooks/useUrlState";
import { sortRuns, type RunSort } from "../../utils/runSort";

interface MultiRunSelectorProps {
  value: string[] | null | undefined;
  onChange: (next: string[]) => void;
}

/**
 * Picks the runs to compare. Options are sorted by name by default, or newest
 * first (by the run's `datasets.txt` marker) — kept in the `run_sort` URL
 * param, absent meaning "name".
 */
function MultiRunSelector({ value, onChange }: MultiRunSelectorProps) {

  const {
    runs,
    loading
  } = useAllRuns();

  const [sortParam, setSortParam] = useUrlParam("run_sort");
  const sort: RunSort = sortParam === "newest" ? "newest" : "name";

  if (loading) return <LoadingState label="Loading runs..." />;

  return (
    <Box sx={{ display: "flex", alignItems: "flex-end", gap: 2, mb: 2 }}>
      <Autocomplete
        multiple
        options={sortRuns(runs, sort)}
        value={value || []}
        onChange={(_event, newValue) => onChange(newValue)}
        sx={{ flexGrow: 1 }}
        renderInput={(params) => (
          <TextField
            {...params}
            variant="standard"
            label="Multiple Run Selector"
            placeholder="Enter runs"
          />
        )}
      />
      <ToggleButtonGroup
        value={sort}
        exclusive
        size="small"
        aria-label="Sort runs"
        onChange={(_event, next: RunSort | null) => next && setSortParam(next === "name" ? null : next)}
      >
        <ToggleButton value="name">Name</ToggleButton>
        <ToggleButton value="newest">Newest first</ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}

export default MultiRunSelector;
