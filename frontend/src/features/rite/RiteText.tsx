import type { RiteBlock, RiteSpeaker } from '../../content/rites';

const SPEAKERS: Record<RiteSpeaker, string> = {
  minister: 'Szafarz',
  all: 'Wszyscy',
  patient: 'Chory',
  communicants: 'Przyjmujący Komunię',
};

/** Tekst jednego kroku obrzędu: słowa, wskazania i warianty „Albo”. */
export function RiteText({ blocks, large }: { blocks: readonly RiteBlock[]; large: boolean }) {
  return (
    <div className={`rite-text ${large ? 'rite-text--large' : ''}`}>
      {/* Treść jest stała, więc indeks jest poprawnym kluczem. */}
      {blocks.map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </div>
  );
}

function Block({ block }: { block: RiteBlock }) {
  if (block.type !== 'line') return <p className={`rite-text__${block.type}`}>{block.text}</p>;
  return (
    <div>
      {block.speaker !== undefined && (
        <span className={`rite-text__speaker rite-text__speaker--${block.speaker}`}>
          {SPEAKERS[block.speaker]}
        </span>
      )}
      <p className="rite-text__line">{block.text}</p>
    </div>
  );
}
