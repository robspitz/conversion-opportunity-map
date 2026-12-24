import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatMoney,
  formatNumber,
  formatPercent,
  runScenario,
  type ScenarioResult,
} from "@/engine";
import { clampPatches } from "@/engine/patch";
import type { Workspace } from "@/hooks/use-workspace";
import { MAX_SCENARIOS } from "@/journey/storage";

/** Saved scenarios beside today. Each is one recalculation of the whole chain. */
export function ScenarioCompare({ workspace }: { workspace: Workspace }) {
  const { validInput, scenarios, currency } = workspace;
  const today = runScenario(validInput);
  const columns = scenarios.map((scenario) => {
    const patches = clampPatches(validInput, scenario.patches);
    return {
      scenario,
      result: runScenario(validInput, {
        rates: patches.rates,
        ...(patches.retention !== null ? { retention: patches.retention } : {}),
      }),
    };
  });

  const rows: { label: string; value: (result: ScenarioResult) => string }[] = [
    { label: "Customers a month", value: (result) => formatNumber(result.customers, 1) },
    { label: "Monthly revenue", value: (result) => formatMoney(result.monthlyRevenue, currency) },
    { label: "12-month value", value: (result) => formatMoney(result.twelveMonthValue, currency) },
    { label: "Overall conversion", value: (result) => formatPercent(result.overallConversion, 3) },
    {
      label: "Cost per customer",
      value: (result) => formatMoney(result.costPerCustomer, currency, 2),
    },
  ];

  return (
    <section aria-labelledby="scenarios-heading" className="mt-10">
      <h2 id="scenarios-heading" className="font-display text-2xl font-semibold">
        Scenarios
      </h2>
      {scenarios.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Patch the pipes, then save up to {MAX_SCENARIOS} scenarios to compare with today.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            All estimates. 12-month value is the value of customers won over the next year, not a
            revenue forecast.
          </p>
          <div className="mt-3 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-36">Measure</TableHead>
                  <TableHead className="min-w-28 text-right">Today</TableHead>
                  {columns.map(({ scenario }) => (
                    <TableHead key={scenario.id} className="min-w-44 py-2 text-right align-top">
                      <Input
                        aria-label={`Name of ${scenario.name}`}
                        className="h-8 text-right"
                        value={scenario.name}
                        maxLength={30}
                        onChange={(event) =>
                          workspace.renameScenario(scenario.id, event.target.value)
                        }
                      />
                      <span className="mt-1 flex justify-end gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => workspace.loadScenario(scenario.id)}
                        >
                          Show on pipes
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={`Delete ${scenario.name}`}
                          onClick={() => workspace.deleteScenario(scenario.id)}
                        >
                          Delete
                        </Button>
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.label}>
                    <TableCell className="font-medium">{row.label}</TableCell>
                    <TableCell className="text-right">{row.value(today)}</TableCell>
                    {columns.map(({ scenario, result }) => (
                      <TableCell key={scenario.id} className="text-right font-semibold">
                        {row.value(result)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
