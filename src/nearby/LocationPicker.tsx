import { type FormEvent, useEffect, useState } from 'react';
import { errorMessage, isAbort } from '../shared/http';
import { useDebounced } from '../shared/useDebounced';
import { type Place, describePosition, detectPosition, searchPlaces } from './location';

interface Props {
  place?: Place;
  onChange: (place: Place) => void;
}

export function LocationPicker({ place, onChange }: Props) {
  const [text, setText] = useState('');
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [status, setStatus] = useState<string>();
  const [detecting, setDetecting] = useState(false);
  const typed = useDebounced(text.trim(), 350);

  useEffect(() => {
    if (typed.length < 3) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    searchPlaces(typed, undefined, controller.signal)
      .then((places) => {
        setSuggestions(places);
        setStatus(places.length ? undefined : `No place called "${typed}" was found.`);
      })
      .catch((error: unknown) => {
        if (!isAbort(error)) setStatus(`Place search failed. ${errorMessage(error)}`);
      });
    return () => controller.abort();
  }, [typed]);

  const choose = (chosen: Place) => {
    onChange(chosen);
    setText('');
    setSuggestions([]);
    setStatus(undefined);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (suggestions[0]) choose(suggestions[0]);
  };

  const detect = async () => {
    setDetecting(true);
    setStatus(undefined);
    try {
      const position = await detectPosition();
      choose({ ...position, label: 'Your location' });
      const label = await describePosition(position).catch(() => undefined);
      if (label) onChange({ ...position, label: `Your location (${label})` });
    } catch (error) {
      setStatus(errorMessage(error));
    } finally {
      setDetecting(false);
    }
  };

  return (
    <form className="location" onSubmit={submit}>
      <label htmlFor="location">Where</label>
      <div className="row">
        <input
          id="location"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={place?.label ?? 'Type an area or city'}
          autoComplete="off"
        />
        <button type="button" className="secondary" onClick={detect} disabled={detecting}>
          {detecting ? 'Finding you…' : 'Use my location'}
        </button>
      </div>
      {suggestions.length > 0 && (
        <ul className="suggestions" aria-label="Matching places">
          {suggestions.map((suggestion) => (
            <li key={suggestion.label}>
              <button type="button" onClick={() => choose(suggestion)}>
                {suggestion.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {status && (
        <p className="hint error" role="alert">
          {status}
        </p>
      )}
    </form>
  );
}
