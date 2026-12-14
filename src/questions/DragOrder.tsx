import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { parseList } from "../engine/grader";
import type { DragOrderQuestion } from "../engine/types";
import type { QuestionViewProps } from "./types";

/**
 * Drag cards into order. Also: ▲▼ buttons on each card, and dnd-kit's keyboard mode
 * (focus a card's handle, Space to lift, arrows to move, Space to drop).
 */
export function DragOrder({ question, value, onChange, result }: QuestionViewProps<DragOrderQuestion>) {
  const order = parseList<string>(value) ?? question.items;
  const correct = parseList<string>(question.answer)!;
  const locked = result !== null;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    // Space only, so Enter always means "Check" and never "drop".
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  const move = (from: number, to: number) => {
    if (locked || to < 0 || to >= order.length) return;
    onChange(JSON.stringify(arrayMove(order, from, to)));
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) move(order.indexOf(String(active.id)), order.indexOf(String(over.id)));
  };

  return (
    <div className="flex w-full max-w-md flex-col gap-2">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy} disabled={locked}>
          <ol className="flex flex-col gap-3" aria-label="Items to put in order">
            {order.map((item, i) => (
              <SortableCard
                key={item}
                item={item}
                index={i}
                count={order.length}
                locked={locked}
                state={!locked ? "idle" : item === correct[i] ? "right" : "wrong"}
                onMove={(to) => move(i, to)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableCard({
  item,
  index,
  count,
  locked,
  state,
  onMove,
}: {
  item: string;
  index: number;
  count: number;
  locked: boolean;
  state: "idle" | "right" | "wrong";
  onMove: (to: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item, disabled: locked });
  const tone = {
    idle: "border-mist bg-paper shadow-[0_4px_0_var(--color-mist)]",
    right: "border-leaf bg-leaf-light",
    wrong: "border-coral bg-coral-light",
  }[state];

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-3 ${tone} ${isDragging ? "z-10 scale-105 shadow-xl" : ""}`}
      data-testid="order-item"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag ${item}`}
        disabled={locked}
        className="cursor-grab touch-none text-mist-dark active:cursor-grabbing disabled:cursor-default"
      >
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden>
          {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.8" fill="currentColor" />))}
        </svg>
      </button>
      <span className="flex-1 font-display text-3xl font-semibold">{item}</span>
      {!locked && (
        <div className="flex flex-col">
          <button
            type="button"
            aria-label={`Move ${item} up`}
            disabled={index === 0}
            onClick={() => onMove(index - 1)}
            className="px-2 text-ink-soft hover:text-leaf disabled:opacity-20 cursor-pointer"
          >
            ▲
          </button>
          <button
            type="button"
            aria-label={`Move ${item} down`}
            disabled={index === count - 1}
            onClick={() => onMove(index + 1)}
            className="px-2 text-ink-soft hover:text-leaf disabled:opacity-20 cursor-pointer"
          >
            ▼
          </button>
        </div>
      )}
    </li>
  );
}
