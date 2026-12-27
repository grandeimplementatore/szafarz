interface DistrictPickerProps {
  options: { code: string; minister: string; count: string }[];
  selected: string;
  onSelect: (code: string) => void;
}

/** Kafelki wyboru osiedla z szafarzem i liczbą zaplanowanych chorych. */
export function DistrictPicker({ options, selected, onSelect }: DistrictPickerProps) {
  return (
    <div className="district-picker" role="group" aria-label="Osiedle">
      {options.map(({ code, minister, count }) => (
        <button
          key={code}
          type="button"
          className="district-picker__item"
          aria-pressed={code === selected}
          onClick={() => {
            onSelect(code);
          }}
        >
          <span className="district-picker__code">{code}</span>
          <span className="district-picker__detail">{minister}</span>
          <span className="district-picker__detail">{count}</span>
        </button>
      ))}
    </div>
  );
}
