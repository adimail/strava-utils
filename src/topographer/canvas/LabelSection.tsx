import { useState } from "react";
import { useTopographerStore } from "@/store/useTopographerStore";
import { Type, Trash2, Move } from "lucide-react";
import { ControlSlider } from "../dom/ControlPanel";

export function LabelSection() {
  const {
    labels,
    activeLabelId,
    placingLabelText,
    setPlacingLabelText,
    setActiveLabelId,
    removeLabel,
    updateLabel,
  } = useTopographerStore();

  const [inputValue, setInputValue] = useState("");

  const handleInsert = () => {
    const text = inputValue.trim().substring(0, 50);
    if (text) {
      setPlacingLabelText(text);
      setInputValue("");
    }
  };

  return (
    <div className="bg-surface border border-border rounded overflow-hidden">
      <div className="h-6 bg-panel-header px-2 flex items-center gap-2">
        <Type size={12} className="text-text-secondary" />
        <span className="font-bold text-[10px] uppercase tracking-wider text-text-secondary">
          Labels
        </span>
      </div>
      <div className="p-3 space-y-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            maxLength={50}
            placeholder="Enter label text..."
            className="flex-1 bg-muted border border-border rounded px-2 py-1 text-[10px] text-white outline-none focus:border-brand"
            onKeyDown={(e) => e.key === "Enter" && handleInsert()}
          />
          <button
            onClick={handleInsert}
            disabled={!inputValue.trim() || !!placingLabelText}
            className="bg-brand text-black px-3 rounded text-[10px] font-bold disabled:opacity-50 transition-colors"
          >
            Insert
          </button>
        </div>

        {placingLabelText && (
          <div className="text-[10px] text-brand animate-pulse text-center">
            Click on terrain to place text (Esc to cancel)
          </div>
        )}

        <div className="flex items-start gap-2 p-2 bg-white/5 rounded border border-white/5">
          <Move size={12} className="text-brand mt-0.5 shrink-0" />
          <p className="text-[9px] text-text-secondary leading-tight">
            Hold <span className="text-white font-bold">Ctrl / ⌘</span> and drag
            any text on the model to move it.
          </p>
        </div>

        {labels.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border">
            {labels.map((label) => (
              <div key={label.id} className="space-y-2">
                <div
                  className={`flex items-center justify-between p-1.5 rounded cursor-pointer transition-colors ${
                    activeLabelId === label.id
                      ? "bg-white/10"
                      : "hover:bg-white/5"
                  }`}
                  onClick={() => setActiveLabelId(label.id)}
                >
                  <span className="text-[10px] text-white truncate pr-2">
                    {label.text}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeLabel(label.id);
                    }}
                    className="text-text-dim hover:text-error transition-colors"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                {activeLabelId === label.id && (
                  <div className="px-1.5 pb-2 space-y-3 pt-1 border-l border-brand/30 ml-1 pl-2">
                    <ControlSlider
                      label="Font Size"
                      value={label.size}
                      min={10}
                      max={1000}
                      onChange={(v) => updateLabel(label.id, { size: v })}
                    />
                    <ControlSlider
                      label="Thickness"
                      value={label.height}
                      min={1}
                      max={100}
                      onChange={(v) => updateLabel(label.id, { height: v })}
                    />
                    <ControlSlider
                      label="Rotation"
                      value={label.localRotation}
                      min={0}
                      max={360}
                      onChange={(v) =>
                        updateLabel(label.id, { localRotation: v })
                      }
                    />
                    <ControlSlider
                      label="Ground Sink"
                      value={label.sink}
                      min={0}
                      max={200}
                      step={1}
                      onChange={(v) => updateLabel(label.id, { sink: v })}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
