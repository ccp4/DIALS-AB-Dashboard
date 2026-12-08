import { Autocomplete, Box, TextField, Typography } from "@mui/material";
import Chart from "../Chart";
import LoadingState from "../LoadingState";
import { tokens } from "../../theme/tokens";
import { STANDARD_DATA_ZOOM, summaryBoxGraphic, parityScatterSkeleton } from "../../theme/chartChrome";
import { niceCeil } from "../../utils/chartScale";
import { abSummary } from "../../utils/abSummary";
import { useApi } from "../../hooks/useApi";
import { useUrlParam } from "../../hooks/useUrlState";

interface RuntimeResponse {
  A: [string, number][];
  B: [string, number][];
}

interface StageTimingResponse {
  stages: string[];
  A: Record<string, [string, number][]>;
  B: Record<string, [string, number][]>;
}

const ALL_STAGES = "All stages (cumulative)";

/**
 * A vs B runtime parity scatter, for the whole xia2 job or one selected stage
 * (`dials.integrate` etc.). The stage lives in the shared `stage` URL param,
 * so every run's chart compares the same stage.
 *
 * Whole-job runtime is a poor measure of a B build that changes only one
 * stage: A runs before B on the same node, so A's early image-reading
 * stages pay the cold-cache cost and the total is biased towards B.
 */
function RuntimeABChart({ run }: { run?: string }) {
  const [stage, setStage] = useUrlParam("stage");
  const stages = useApi<StageTimingResponse>(run ? `/runs/${run}/stage_timing` : null);
  const cumulative = useApi<RuntimeResponse>(run && !stage ? `/runs/${run}/cumulative` : null);

  const stageOptions = [ALL_STAGES, ...(stages.data?.stages ?? [])];
  // A stage chosen on another run's chart that this run never ran.
  const stageMissing = !!stage && !!stages.data && !stages.data.stages.includes(stage);
  const loading = stage ? stages.loading : cumulative.loading;

  const data: RuntimeResponse | null = stage
    ? stages.data && { A: stages.data.A[stage] ?? [], B: stages.data.B[stage] ?? [] }
    : cumulative.data;

  const title = `${stage ?? "Cumulative"} Runtime: A vs B`;

  const selector = (
    <Box sx={{ mb: 2 }}>
      <Autocomplete
        options={stage && !stageOptions.includes(stage) ? [...stageOptions, stage] : stageOptions}
        value={stage ?? ALL_STAGES}
        disableClearable
        disabled={!run}
        onChange={(_event, value) => setStage(value === ALL_STAGES ? null : value)}
        sx={{ width: 300 }}
        renderInput={(params) => <TextField {...params} label="Stage" variant="outlined" />}
      />
      {stageMissing && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {run} has no {stage} stage.
        </Typography>
      )}
      {!stage && run && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Whole-job runtime includes stages B may not change, and A runs before B, so A pays the
          cold-cache image reads. Select the stage B changes for a fairer comparison.
        </Typography>
      )}
    </Box>
  );

  if (loading) return <>{selector}<LoadingState label="Loading timings..." /></>;

  const chartStyle = { height: tokens.chart.height.tall, width: tokens.chart.width.main };

  const bLookup = Object.fromEntries(data?.B ?? []);
  const points = (data?.A ?? [])
    .map(([dataset, aValue]) => ({
      dataset,
      A: aValue,
      B: bLookup[dataset] ?? null,
    }))
    .filter((p) => Number.isFinite(p.A) && Number.isFinite(p.B))
    .map((p) => ({ ...p, B: p.B!, value: [p.A, p.B!] as [number, number] }));

  const maxValue = niceCeil(Math.max(...points.flatMap((p) => [p.A, p.B]), 1));

  // No run selected, or a run with nothing comparable — same real-axes
  // skeleton either way, just with nothing plotted.
  if (!points.length) {
    return (
      <>
        {selector}
        <Chart
          option={parityScatterSkeleton({
            title,
            xName: "A Runtime (s)",
            yName: "B Runtime (s)",
          })}
          style={chartStyle}
        />
      </>
    );
  }

  const { regression, text: regressionSummary } = abSummary(points, "lower");

  const series = [
    {
      name: "x = y",
      type: "line",
      data: [[0, 0], [maxValue, maxValue]],
      symbol: "none",
      silent: true,
      animation: false,
      lineStyle: { color: tokens.line.reference, width: 1, type: "dashed" },
      z: 0,
    },
    {
      name: run,
      type: "scatter",
      symbolSize: 6,
      itemStyle: { color: tokens.ink.strong, opacity: 0.7 },
      emphasis: {
        scale: true,
        itemStyle: {
          opacity: 1,
          borderColor: tokens.ink.strong,
          borderWidth: 1,
        },
      },
      data: points,
      z: 2,
    },
  ];

  if (regression) {
    series.splice(1, 0, {
      name: "Regression",
      type: "line",
      data: regression.points,
      symbol: "none",
      silent: true,
      animation: false,
      lineStyle: { color: tokens.series[0]!, width: 2, type: "solid" },
      z: 1,
    });
  }

  const option = {
    title: {
      text: title,
    },

    graphic: regressionSummary ? summaryBoxGraphic(regressionSummary) : undefined,

    tooltip: {
      trigger: "item",
      formatter: (params: { data?: { dataset: string; A: number; B: number } }) => {
        const d = params.data;

        if (!d || d.dataset === undefined) return "";

        return `
          <strong>${d.dataset}</strong><br/>
          A: ${d.A.toFixed(2)} s<br/>
          B: ${d.B.toFixed(2)} s<br/>
          Difference: ${(d.B - d.A).toFixed(2)} s
        `;
      },
    },

    xAxis: {
      type: "value",
      name: "A Runtime (s)",
      nameLocation: "middle",
      nameGap: 30,
      nameTextStyle: { color: tokens.variant.A, fontWeight: 600 },
      min: 0,
      max: maxValue,
      scale: true,
    },

    yAxis: {
      type: "value",
      name: "B Runtime (s)",
      nameLocation: "middle",
      nameGap: 45,
      nameRotate: 90,
      nameTextStyle: { color: tokens.variant.B, fontWeight: 600 },
      min: 0,
      max: maxValue,
      scale: true,
    },

    grid: {
      containLabel: true,
    },

    dataZoom: STANDARD_DATA_ZOOM,

    series,
  };

  return <>{selector}<Chart option={option} style={chartStyle} /></>;
}

export default RuntimeABChart;