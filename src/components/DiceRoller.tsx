import { useState } from "react";
import { useStore } from "../store";

const DICE = [4, 6, 8, 10, 12, 20, 100];

export default function DiceRoller() {
  const speaker = useStore((s) => s.selected());
  const curDie = useStore((s) => s.curDie);
  const dieCount = useStore((s) => s.dieCount);
  const advMode = useStore((s) => s.advMode);
  const hidden = useStore((s) => s.hidden);
  const setDie = useStore((s) => s.setDie);
  const setCount = useStore((s) => s.setCount);
  const setAdv = useStore((s) => s.setAdv);
  const toggleHidden = useStore((s) => s.toggleHidden);
  const sendMsg = useStore((s) => s.send);

  const [text, setText] = useState("");

  const speakerName = speaker?.player ? speaker.name : "Lazarus";

  const submit = () => {
    sendMsg(text);
    setText("");
  };

  return (
    <div className="border-t border-borderc bg-panel3 rounded-b-xl p-2">
      <div className="bg-maroon text-[#f7e9d5] font-cinzel text-xs px-2.5 py-0.5 rounded-t-md inline-block">
        {speakerName}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Type a message… try: I fire my crossbow {1d20 + dex + prof}!"
        className="w-full border border-borderc rounded-b-lg rounded-tr-lg bg-panel p-2.5 resize-none h-[54px] outline-none text-[13px]"
      />

      <div className="flex gap-1.5 mt-1.5">
        {DICE.map((d) => (
          <button
            key={d}
            onClick={() => setDie(d)}
            className={
              "flex-1 py-1.5 rounded-lg border border-borderc font-cinzel text-xs relative " +
              (curDie === d && !advMode
                ? "bg-orangerow text-[#43240f] font-semibold"
                : "bg-panel text-inksoft")
            }
          >
            D{d}
            {curDie === d && !advMode && (
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-orange text-[#43240f] text-[9px] w-[15px] h-[15px] rounded-full grid place-items-center font-cinzel">
                {dieCount}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 mt-2.5 items-center">
        <button onClick={() => setText("")} className="px-2.5 py-1.5 rounded-lg bg-panel border border-borderc font-cinzel text-[11px] text-inksoft">
          Clear
        </button>
        <button
          onClick={() => setAdv(advMode === "adv" ? null : "adv")}
          className={"px-2.5 py-1.5 rounded-lg border border-borderc font-cinzel text-[11px] " + (advMode === "adv" ? "bg-orangerow text-[#43240f]" : "bg-panel text-inksoft")}
        >
          Adv
        </button>
        <button
          onClick={() => setAdv(advMode === "dis" ? null : "dis")}
          className={"px-2.5 py-1.5 rounded-lg border border-borderc font-cinzel text-[11px] " + (advMode === "dis" ? "bg-orangerow text-[#43240f]" : "bg-panel text-inksoft")}
        >
          Dis
        </button>
        <button
          onClick={toggleHidden}
          className={"px-2.5 py-1.5 rounded-lg border border-borderc font-cinzel text-[11px] " + (hidden ? "bg-orangerow text-[#43240f]" : "bg-panel text-inksoft")}
        >
          Hidden
        </button>
        <div className="flex items-center gap-1 ml-auto">
          <button onClick={() => setCount(dieCount - 1)} className="w-[26px] h-[26px] rounded-md bg-panel border border-borderc text-[15px]">
            －
          </button>
          <span className="w-[30px] text-center font-cinzel">{dieCount}</span>
          <button onClick={() => setCount(dieCount + 1)} className="w-[26px] h-[26px] rounded-md bg-panel border border-borderc text-[15px]">
            ＋
          </button>
        </div>
        <button onClick={submit} className="bg-maroon hover:bg-maroondk text-[#f7e9d5] px-4 py-2 rounded-lg font-cinzel text-[13px] flex items-center gap-1.5">
          Send ➤
        </button>
      </div>
    </div>
  );
}
