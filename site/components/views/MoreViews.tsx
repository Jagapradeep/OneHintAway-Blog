// The less common views (schema v2): map, bars and grid. One chunk, loaded only
// by patterns that use one of them. Rows of the player's .vz-grid.
import type { BarsView as BarsData, GridView as GridData, MapEntry, MapView as MapData } from "@/visualizer/schema.ts";
import { apart, vars } from "./vars.ts";

const Label = ({ text }: { text?: string }) => (text ? <div className="vz-stack-label">{text}</div> : null);

/** `all` is every entry the map holds at some step of the trace: each keeps its
 *  place from the start, an empty slot until the map really has it, so nothing jumps.
 *  `lens` is the most letters each entry ever has. Slots are all as wide as the longest, so rows
 *  line up; phones give each slot its own width, which saves rows. */
export function MapView({ view, all, lens }: { view: MapData; all: MapEntry[]; lens: Record<string, number> }) {
  return (
    <>
      <Label text={view.label ?? "Map"} />
      <div className="vz-map" style={vars({ "--len": Math.max(1, ...all.map((e) => lens[e.id] ?? 1)), "--per": all.length > 6 ? Math.ceil(all.length / 2) : Math.max(1, all.length) })}>
        {all.map((slot) => {
          const e = view.entries.find((x) => x.id === slot.id);
          return (
            <div key={slot.id} className={e ? `vz-entry vz-e-${e.state}` : "vz-entry vz-entry-off"} style={vars({ "--own": lens[slot.id] ?? 1 })}>
              {e && <b>{e.k}</b>}
              {e && <span>{e.v}</span>}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function BarsView({ view }: { view: BarsData }) {
  const max = Math.max(1, ...view.bars.map((b) => b.h));
  return (
    <>
      <Label text={view.label} />
      <div className="vz-bars" style={vars({ "--max": max })}>
        {view.bars.map((b) => (
          <div key={b.id} className={`vz-bar vz-b-${b.state}`} style={vars({ "--h": b.h, "--w": b.water })}>
            <i className="vz-water" />
            <i className="vz-wall" />
          </div>
        ))}
      </div>
      <div className="vz-idx">
        {view.bars.map((b) => (
          <span key={b.id}>{b.h}</span>
        ))}
      </div>
      <div className="vz-ptrs vz-ptrs-bottom">
        {view.pointers.map((ptr) => (
          <div key={ptr.id} className={`vz-ptr${apart(ptr, view.pointers)}`} style={vars({ "--at": ptr.at })}>
            <i />
            <span>{ptr.label}</span>
          </div>
        ))}
      </div>
    </>
  );
}

export function GridView({ view }: { view: GridData }) {
  return (
    <>
      <Label text={view.label} />
      <div className="vz-row vz-board" style={vars({ "--m": Math.max(...view.rows.map((r) => r.length)) })}>
      {view.rows.map((row, y) => (
        <div key={y} className="vz-cells">
          {row.map((c, x) => (
            <div key={c.id} className={`vz-cell vz-${c.state}`} style={vars({ "--at": x })}>
              <span>{c.v}</span>
            </div>
          ))}
        </div>
      ))}
      </div>
    </>
  );
}
