"use client";
import { useMemo } from "react";
import type { Seat } from "../lib/contracts";
import { copy } from "../lib/es-MX";

type SeatState = Seat["status"] | "own" | "pending";
type Selection = {
  heldSeatIds: ReadonlySet<string>;
  pendingSeatId?: string;
  enabled: boolean;
  busy: boolean;
  onSelect: (seat: Seat) => void;
};

const markers: Record<SeatState, string> = {
  available: "○",
  own: "✓",
  held: "−",
  purchased: "×",
  pending: "…",
};
const inventoryStates: SeatState[] = ["available", "held", "purchased"];
const pickerStates: SeatState[] = [
  "available",
  "own",
  "held",
  "purchased",
  "pending",
];

export function BusSeatMap({
  seats,
  selection,
}: {
  seats: readonly Seat[];
  selection?: Selection;
}) {
  const rows = useMemo(() => {
    const ordered = [...seats].sort((a, b) => a.seatNumber - b.seatNumber);
    return Array.from({ length: Math.ceil(ordered.length / 4) }, (_, index) =>
      ordered.slice(index * 4, index * 4 + 4),
    );
  }, [seats]);

  if (!rows.length) return null;

  const renderSeat = (seat: Seat) => {
    const own = selection?.heldSeatIds.has(seat.id) ?? false;
    const state =
      selection?.pendingSeatId === seat.id
        ? "pending"
        : own
          ? "own"
          : seat.status;
    const name = `${copy.trip.seat} ${seat.seatNumber} · ${copy.trip[state]}`;
    const face = (
      <>
        <span aria-hidden="true">{seat.seatNumber}</span>
        <span className="seat-marker" aria-hidden="true">
          {markers[state]}
        </span>
      </>
    );
    return selection ? (
      <button
        key={seat.id}
        type="button"
        className="bus-seat"
        data-seat={state}
        aria-label={name}
        aria-pressed={own}
        disabled={
          !selection.enabled ||
          selection.busy ||
          (!own && seat.status !== "available")
        }
        onClick={() => selection.onSelect(seat)}
      >
        {face}
      </button>
    ) : (
      <span key={seat.id} className="bus-seat" data-seat={state}>
        {face}
        <span className="sr-only">{name}</span>
      </span>
    );
  };

  return (
    <figure className="bus-map">
      <figcaption className="bus-key">
        <p className="bus-caption">{copy.trip.illustrativeLayout}</p>
        <ul className="bus-legend" role="list" aria-label={copy.trip.legend}>
          {(selection ? pickerStates : inventoryStates).map((state) => (
            <li key={state}>
              <span className="bus-swatch" data-seat={state} aria-hidden="true">
                {markers[state]}
              </span>
              {copy.trip[state]}
            </li>
          ))}
        </ul>
      </figcaption>
      <div className="bus-shell">
        <div className="bus-front">
          {copy.trip.busFront}
          <span className="bus-wheel" aria-hidden="true" />
        </div>
        <div
          className="bus-cabin"
          role="region"
          aria-label={copy.trip.seatMap}
          tabIndex={0}
        >
          <ol className="bus-rows" role="list">
            {rows.map((row, index) => (
              <li key={row[0].id} className="bus-row">
                {row.slice(0, 2).map(renderSeat)}
                <span className="bus-row-number" aria-hidden="true">
                  {index + 1}
                </span>
                {row.slice(2).map(renderSeat)}
              </li>
            ))}
          </ol>
        </div>
        <div className="bus-tail" aria-hidden="true" />
      </div>
    </figure>
  );
}
