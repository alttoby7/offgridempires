import type { Kit } from "./demo-data";
import { computeUseCaseRatings } from "./use-case-ratings";

/**
 * Specs the discovery parser got wrong, applied when kits.json is exported.
 * It read the RV5 product page's 1,800W solar INPUT limit as included panels, and
 * gave the "Unit Only" variant the B4810 battery that only the sets include.
 * Checked against shopsolarkits.com on 2027-01-02.
 */
const NOT_INCLUDED: Record<string, { panels?: true; battery?: true }> = {
  "bluetti-1800w-bluetti-rv-rv5-power-hub-unit-only": { panels: true, battery: true },
  "bluetti-1800w-bluetti-rv-basic-solution-set-rv5-power-hub-b4810-b": { panels: true },
  "bluetti-1800w-bluetti-rv-smart-solution-set-rv5-power-hub-b4810-b": { panels: true },
};

export function applySpecCorrections<T extends Kit>(kits: T[]): T[] {
  return kits.map((kit) => {
    const fix = NOT_INCLUDED[kit.slug];
    if (!fix) return kit;

    const panelWatts = fix.panels ? 0 : kit.panelWatts;
    const storageWh = fix.battery ? 0 : kit.storageWh;
    const included = {
      ...kit.included,
      ...(fix.panels ? { panels: false } : {}),
      ...(fix.battery ? { battery: false } : {}),
    };
    const flags = Object.values(included);
    const completeness = Math.round((flags.filter(Boolean).length / flags.length) * 100);
    const useCaseRatings = computeUseCaseRatings({
      storageWh,
      panelWatts,
      inverterWatts: kit.inverterWatts,
      completeness,
      chemistry: kit.chemistry,
    });
    const gone = new Set([fix.panels && "Solar Panels", fix.battery && "Battery"]);

    return {
      ...kit,
      panelWatts,
      storageWh,
      included,
      completeness,
      costPerW: panelWatts > 0 ? kit.costPerW : "N/A",
      costPerWh: storageWh > 0 ? kit.costPerWh : "N/A",
      useCaseRatings,
      useCases: Object.entries(useCaseRatings)
        .filter(([, v]) => v === "excellent" || v === "good")
        .map(([uc]) => uc),
      items: kit.items.map((item) =>
        gone.has(item.role)
          ? { ...item, isIncluded: false, name: "Not included", specs: "", quantity: 1 }
          : item
      ),
    };
  });
}
