import styles from "./choices.module.css";

/** One row of choices, of which one is on. */
export function Choices<T extends string>({ label, options, value, onChoose }: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChoose: (one: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.choices}>
      {options.map(([one, name]) => (
        <button key={one} type="button" aria-pressed={value === one} onClick={() => onChoose(one)}>{name}</button>
      ))}
    </div>
  );
}
